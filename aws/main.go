package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/Caripson/QReady/internal/pilot"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/smithy-go"
)

const (
	region  = "us-east-1"
	object  = "private/quota-v1.json"
	maximum = 256 * 1024
)

type api interface {
	GetObject(context.Context, *s3.GetObjectInput, ...func(*s3.Options)) (*s3.GetObjectOutput, error)
	PutObject(context.Context, *s3.PutObjectInput, ...func(*s3.Options)) (*s3.PutObjectOutput, error)
}
type ledgerStore struct {
	client api
	bucket string
}

var stopped = errors.New("paused")

// Never initialise or reset a ledger from a public request. A missing object,
// permission problem or truncated response closes the service.
func (s ledgerStore) Load(ctx context.Context) (pilot.Ledger, string, error) {
	var empty pilot.Ledger
	r, err := s.client.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(object)})
	if err != nil {
		return empty, "", stopped
	}
	defer r.Body.Close()
	data, err := io.ReadAll(io.LimitReader(r.Body, maximum+1))
	if err != nil || len(data) > maximum || r.ETag == nil || *r.ETag == "" {
		return empty, "", stopped
	}
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	var l pilot.Ledger
	if d.Decode(&l) != nil || d.Decode(&struct{}{}) != io.EOF || l.Version != 1 {
		return empty, "", stopped
	}
	return l, *r.ETag, nil
}
func (s ledgerStore) Replace(ctx context.Context, l pilot.Ledger, revision string) error {
	data, err := json.Marshal(l)
	if err != nil || len(data) > maximum || revision == "" || revision == "*" {
		return stopped
	}
	_, err = s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket: aws.String(s.bucket), Key: aws.String(object), ContentType: aws.String("application/json"),
		IfMatch: aws.String(revision), Body: bytes.NewReader(data),
	})
	if err == nil {
		return nil
	}
	var code smithy.APIError
	if errors.As(err, &code) && (code.ErrorCode() == "PreconditionFailed" || code.ErrorCode() == "ConditionalRequestConflict") {
		return pilot.Conflict
	}
	return stopped
}

var ledger = sync.OnceValues(func() (ledgerStore, error) {
	bucket := os.Getenv("QREADY_QUOTA_BUCKET")
	if os.Getenv("AWS_REGION") != region || bucket == "" {
		return ledgerStore{}, stopped
	}
	cfg, err := config.LoadDefaultConfig(context.Background(), config.WithRegion(region), config.WithRetryMaxAttempts(1))
	if err != nil {
		return ledgerStore{}, stopped
	}
	return ledgerStore{s3.NewFromConfig(cfg), bucket}, nil
})

var handler = sync.OnceValue(func() http.Handler {
	off := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", pilot.Pages)
		w.WriteHeader(503)
		io.WriteString(w, `{"issue":"paused"}`)
	})
	if os.Getenv("QREADY_PILOT") != "enabled" {
		return off
	}
	store, err := ledger()
	if err != nil {
		return off
	}
	links, err := signedLinks(os.Getenv("QREADY_DISTRIBUTION"), os.Getenv("QREADY_KEY_ID"), os.Getenv("QREADY_URL_KEY"))
	if err != nil {
		return off
	}
	svc, err := pilot.New(store, pilot.GitHub{ClientID: os.Getenv("QREADY_GITHUB_ID"), Secret: os.Getenv("QREADY_GITHUB_SECRET")}, []byte(os.Getenv("QREADY_SESSION_KEY")), []byte(os.Getenv("QREADY_QUOTA_KEY")), links)
	if err != nil {
		return off
	}
	return meter(store, svc)
})

func meter(store pilot.Store, handler http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
		defer cancel()
		if r.Header.Get("Origin") != pilot.Pages || r.Header.Get("Content-Type") != "application/json" {
			w.WriteHeader(403)
			return
		}
		if !pilot.Admit(ctx, store, time.Now()) {
			w.Header().Set("Access-Control-Allow-Origin", pilot.Pages)
			w.WriteHeader(503)
			io.WriteString(w, `{"issue":"paused"}`)
			return
		}
		handler.ServeHTTP(w, r.WithContext(ctx))
	})
}

// Buffered responses only. No raw event logging, forwarding or retries.
func invoke(ctx context.Context, e events.LambdaFunctionURLRequest) events.LambdaFunctionURLResponse {
	headers := map[string]string{"Cache-Control": "no-store", "Content-Type": "application/json", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff"}
	refused := events.LambdaFunctionURLResponse{StatusCode: 403, Headers: headers, Body: `{"issue":"blocked"}`}
	if e.RequestContext.HTTP.Method != "POST" || (e.RawPath != "/session" && !checkLink.MatchString(e.RawPath)) || e.RawQueryString != "" || e.IsBase64Encoded || len(e.Body) == 0 || len(e.Body) > 1024 {
		return refused
	}
	sum := sha256.Sum256([]byte(e.Body))
	if e.Headers["x-amz-content-sha256"] != hex.EncodeToString(sum[:]) {
		return refused
	}
	r, err := http.NewRequestWithContext(ctx, "POST", e.RawPath, strings.NewReader(e.Body))
	if err != nil {
		return refused
	}
	for key, value := range e.Headers {
		switch strings.ToLower(key) {
		case "content-type", "origin", "x-qready-session":
			r.Header.Set(key, value)
		}
	}
	w := httptest.NewRecorder()
	handler().ServeHTTP(w, r)
	for k := range w.Header() {
		headers[k] = w.Header().Get(k)
	}
	if w.Body.Len() > 65536 {
		return refused
	}
	return events.LambdaFunctionURLResponse{StatusCode: w.Code, Headers: headers, Body: w.Body.String()}
}

// SNS delivers its own envelope. A public POST body, even if it looks
// identical to an SNS payload, remains a string inside the URL event.
type event struct {
	events.LambdaFunctionURLRequest
	Records []events.SNSEventRecord `json:"Records"`
}

func (e event) stopSignal(topic string) bool {
	if topic == "" || e.RawPath != "" || len(e.Records) != 1 {
		return false
	}
	r := e.Records[0]
	return r.EventSource == "aws:sns" && r.SNS.Type == "Notification" && r.SNS.TopicArn == topic
}

// A stop can never reset usage counters or reopen the service. In
// particular, the function needs no IAM permission to administer Lambda.
func pause(ctx context.Context, store pilot.Store) error {
	for range 3 {
		record, revision, err := store.Load(ctx)
		if err != nil {
			return stopped
		}
		if record.Stopped {
			return nil
		}
		record.Stopped = true
		err = store.Replace(ctx, record, revision)
		if err == nil {
			return nil
		}
		if !errors.Is(err, pilot.Conflict) {
			break
		}
	}
	return stopped
}
func handle(ctx context.Context, e event) (events.LambdaFunctionURLResponse, error) {
	if e.stopSignal(os.Getenv("QREADY_STOP_TOPIC")) {
		store, err := ledger()
		if err != nil {
			return events.LambdaFunctionURLResponse{}, stopped
		}
		return events.LambdaFunctionURLResponse{StatusCode: 204}, pause(ctx, store)
	}
	return invoke(ctx, e.LambdaFunctionURLRequest), nil
}
func main() { lambda.Start(handle) }
