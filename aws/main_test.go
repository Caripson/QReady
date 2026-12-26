package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"testing"
	"time"

	"github.com/Caripson/QReady/internal/pilot"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/smithy-go"
)

type mock struct{ data []byte }

func (m *mock) GetObject(_ context.Context, v *s3.GetObjectInput, _ ...func(*s3.Options)) (*s3.GetObjectOutput, error) {
	if *v.Key != object {
		return nil, stopped
	}
	return &s3.GetObjectOutput{Body: io.NopCloser(bytes.NewReader(m.data)), ETag: aws.String("a")}, nil
}
func (m *mock) PutObject(_ context.Context, v *s3.PutObjectInput, _ ...func(*s3.Options)) (*s3.PutObjectOutput, error) {
	if v.IfMatch == nil || *v.IfMatch != "a" {
		return nil, &smithy.GenericAPIError{Code: "PreconditionFailed"}
	}
	m.data, _ = io.ReadAll(v.Body)
	return &s3.PutObjectOutput{}, nil
}
func TestClosedAndConditional(t *testing.T) {
	t.Setenv("QREADY_PILOT", "")
	ctx := context.Background()
	e := events.LambdaFunctionURLRequest{RawPath: "/session", Body: "{}", Headers: map[string]string{"x-amz-content-sha256": "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a"}}
	if invoke(ctx, e).StatusCode != 403 {
		t.Fatal("method")
	}
	e.RequestContext.HTTP.Method = "POST"
	if invoke(ctx, e).StatusCode != 503 {
		t.Fatal("not closed")
	}
	// Test the runtime adapter too. A single non-error return value is
	// invalid even if the inner HTTP function works in isolation.
	raw, err := json.Marshal(e)
	if err != nil {
		t.Fatal(err)
	}
	response, err := lambda.NewHandler(handle).Invoke(ctx, raw)
	if err != nil {
		t.Fatal(err)
	}
	var actual events.LambdaFunctionURLResponse
	if json.Unmarshal(response, &actual) != nil || actual.StatusCode != 503 || actual.Body != `{"issue":"paused"}` {
		t.Fatal("unexpected Lambda runtime response")
	}
	e.RawPath = "/check"
	if invoke(ctx, e).StatusCode != 403 {
		t.Fatal("unsigned route open")
	}
	e.RawPath = "/session"
	e.Body = "[]"
	if invoke(ctx, e).StatusCode != 403 {
		t.Fatal("payload hash skipped")
	}
	store := ledgerStore{&mock{}, "test"}
	if _, _, err := store.Load(ctx); err == nil {
		t.Fatal("empty ledger")
	}
	if err := store.Replace(ctx, pilot.Ledger{Version: 1}, "b"); !errors.Is(err, pilot.Conflict) {
		t.Fatal(err)
	}
	if err := store.Replace(ctx, pilot.Ledger{Version: 1}, "a"); err != nil {
		t.Fatal(err)
	}
	if _, rev, err := store.Load(ctx); err != nil || rev != "a" {
		t.Fatal("not loaded")
	}
}

func TestBudgetSignal(t *testing.T) {
	topic := "arn:aws:sns:us-east-1:000000000000:example"
	signal := event{Records: []events.SNSEventRecord{{EventSource: "aws:sns", SNS: events.SNSEntity{TopicArn: topic, Type: "Notification"}}}}
	if !signal.stopSignal(topic) || signal.stopSignal("") || signal.stopSignal(topic+"x") {
		t.Fatal("untrusted stop")
	}
	raw, _ := json.Marshal(signal)
	public := event{LambdaFunctionURLRequest: events.LambdaFunctionURLRequest{RawPath: "/session", Body: string(raw)}}
	if public.stopSignal(topic) {
		t.Fatal("public request can trigger stop")
	}
	store := ledgerStore{&mock{}, "test"}
	ctx := context.Background()
	if pause(ctx, store) == nil {
		t.Fatal("no ledger")
	}
	if err := store.Replace(ctx, pilot.Ledger{Version: 1, MonthCount: 3, MonthRequests: 13}, "a"); err != nil {
		t.Fatal(err)
	}
	if pause(ctx, store) != nil || pause(ctx, store) != nil {
		t.Fatal("repeated stop")
	}
	rec, _, err := store.Load(ctx)
	if err != nil || !rec.Stopped || rec.MonthCount != 3 || rec.MonthRequests != 13 || pilot.Admit(ctx, store, time.Now()) {
		t.Fatal("overrode usage or failed to stop")
	}
}
