package pilot

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Caripson/QReady/internal/client"
)

// SignURL signs a relative CloudFront path for exactly the requested lifetime.
type SignURL func(string, time.Time) (string, error)

// checkRequest is also the browser wire order used to bind a verification
// link to one precise payload. Only plain ASCII fields reach the signer.
type checkRequest struct {
	Host       string `json:"host"`
	Authorized bool   `json:"authorized"`
	Action     string `json:"action"`
	Token      string `json:"token"`
}

func digest(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])
}
func checkPath(session string, b checkRequest) string {
	path := "/check/" + digest(session)
	if b.Action == "verify" {
		body, _ := json.Marshal(b)
		path += "/" + digest(string(body))
	}
	return path
}

type Service struct {
	links  SignURL
	quota  Quota
	github GitHub
	sign   []byte
	clock  func() time.Time
	prove  func(context.Context, string, string) (func(context.Context) any, string)
}

func New(s Store, identity GitHub, sign, key []byte, links SignURL) (*Service, error) {
	if links == nil || s == nil || identity.ClientID == "" || identity.Secret == "" || len(sign) < 32 || len(key) < 32 || hmac.Equal(sign, key) {
		return nil, errPaused
	}
	return &Service{links: links, quota: Quota{s, key}, github: identity, sign: sign, clock: time.Now, prove: func(ctx context.Context, h, token string) (func(context.Context) any, string) {
		target, issue := client.Prove(ctx, net.DefaultResolver, h, token)
		return target.Measure, issue
	}}, nil
}

const life = 20 * time.Minute
const proofLife = 10 * time.Minute

func (s *Service) session(id string, until int64) string {
	body := "v1." + id + "." + strconv.FormatInt(until, 10)
	return body + "." + tag(s.sign, "session", body)
}
func (s *Service) account(token string, now time.Time) string {
	p := strings.Split(token, ".")
	if len(p) != 4 || p[0] != "v1" || !verifier.MatchString(p[1]) {
		return ""
	}
	exp, err := strconv.ParseInt(p[2], 10, 64)
	if err != nil || exp <= now.Unix() || exp > now.Add(life).Unix() || !hmac.Equal([]byte(token), []byte(s.session(p[1], exp))) {
		return ""
	}
	return p[1]
}

func (s *Service) challenge(id, host, nonce string, expiry int64) string {
	value := strconv.FormatInt(expiry, 10) + "." + nonce
	return "qready=" + value + "." + tag(s.quota.key, "proof", id+"|"+host+"|"+value)
}
func (s *Service) validChallenge(id, host, token string, t time.Time) bool {
	if !strings.HasPrefix(token, "qready=") || len(token) > 120 {
		return false
	}
	parts := strings.Split(token[7:], ".")
	if len(parts) != 3 || len(parts[1]) != 22 {
		return false
	}
	exp, err := strconv.ParseInt(parts[0], 10, 64)
	return err == nil && exp > t.Unix() && exp <= t.Add(proofLife).Unix() && hmac.Equal([]byte(token), []byte(s.challenge(id, host, parts[1], exp)))
}

func (s *Service) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	write := func(code int, v any) { w.WriteHeader(code); _ = json.NewEncoder(w).Encode(v) }
	fail := func(code int, msg string) { write(code, Result{Issue: msg}) }
	if r.Header.Get("Origin") != Pages || r.Method != "POST" || r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" || r.ContentLength > 1024 {
		fail(403, "blocked")
		return
	}
	w.Header().Set("Access-Control-Allow-Origin", Pages)
	w.Header().Set("Access-Control-Expose-Headers", "X-QReady-Remaining")
	input := func(v any) bool {
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		return d.Decode(v) == nil && d.Decode(&struct{}{}) == io.EOF
	}
	now := s.clock()
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	if r.URL.Path == "/session" {
		var body struct {
			Code     string `json:"code"`
			Verifier string `json:"verifier"`
		}
		if !input(&body) {
			fail(400, "login")
			return
		}
		githubID, err := s.github.exchange(ctx, body.Code, body.Verifier)
		if err != nil {
			fail(401, "login")
			return
		}
		id := s.quota.account(githubID)
		avail := s.quota.available(ctx, id, "", "", now)
		if avail.Issue != "" {
			write(429, avail)
			return
		}
		exp := now.Add(life).Unix()
		session := s.session(id, exp)
		url, err := s.links(checkPath(session, checkRequest{}), time.Unix(exp, 0))
		if err != nil || url == "" {
			fail(503, "paused")
			return
		}
		write(200, map[string]any{"session": session, "checkURL": url, "expires": exp, "remaining": avail.Remaining})
		return
	}
	if !strings.HasPrefix(r.URL.Path, "/check/") {
		fail(404, "blocked")
		return
	}
	session := r.Header.Get("X-QReady-Session")
	id := s.account(session, now)
	if id == "" {
		fail(401, "login")
		return
	}
	var b checkRequest
	if !input(&b) || !b.Authorized || !client.PublicName(b.Host) || (b.Action != "challenge" && b.Action != "verify") || (b.Action == "challenge" && b.Token != "") {
		fail(400, "blocked")
		return
	}
	if r.URL.Path != checkPath(session, b) {
		fail(403, "blocked")
		return
	}
	host := strings.ToLower(b.Host)
	if b.Action == "verify" && !s.validChallenge(id, host, b.Token, now) {
		fail(403, "expired")
		return
	}
	avail := s.quota.available(ctx, id, host, b.Token, now)
	if avail.Issue != "" {
		write(429, avail)
		return
	}
	if b.Action == "challenge" {
		sessionEnd, _ := strconv.ParseInt(strings.Split(session, ".")[2], 10, 64)
		expiry := min(now.Add(proofLife).Unix(), sessionEnd)
		var nonce [16]byte
		rand.Read(nonce[:])
		token := s.challenge(id, host, base64.RawURLEncoding.EncodeToString(nonce[:]), expiry)
		verify := checkRequest{host, true, "verify", token}
		url, err := s.links(checkPath(session, verify), time.Unix(expiry, 0))
		if err != nil || url == "" {
			fail(503, "paused")
			return
		}
		write(200, map[string]any{"challenge": token, "verifyURL": url, "expires": expiry, "remaining": avail.Remaining})
		return
	}
	measure, reason := s.prove(ctx, host, b.Token)
	if reason != "" {
		fail(422, reason)
		return
	}
	now = s.clock()
	if ctx.Err() != nil || !s.validChallenge(id, host, b.Token, now) || s.account(r.Header.Get("X-QReady-Session"), now) == "" {
		fail(403, "expired")
		return
	}
	result := s.quota.take(ctx, id, host, b.Token, now)
	if result.Issue != "" {
		write(429, result)
		return
	}
	w.Header().Set("X-QReady-Remaining", strconv.Itoa(result.Remaining))
	write(200, measure(ctx))
}
