package pilot

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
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
	Mode       string `json:"mode,omitempty"`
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

type measurement func(context.Context, bool) any

type Service struct {
	links   SignURL
	quota   Quota
	github  GitHub
	sign    []byte
	clock   func() time.Time
	basic   func(context.Context, string) (measurement, string)
	prove   func(context.Context, string, string) (measurement, string)
	recheck func(context.Context, string, time.Time) (measurement, string)
}

func New(s Store, identity GitHub, sign, key []byte, links SignURL) (*Service, error) {
	if links == nil || s == nil || identity.ClientID == "" || identity.Secret == "" || len(sign) < 32 || len(key) < 32 || hmac.Equal(sign, key) {
		return nil, errPaused
	}
	return &Service{links: links, quota: Quota{s, key}, github: identity, sign: sign, clock: time.Now, basic: func(ctx context.Context, h string) (measurement, string) {
		target, issue := client.Basic(ctx, net.DefaultResolver, h)
		return target.Measure, issue
	}, prove: func(ctx context.Context, h, record string) (measurement, string) {
		target, issue := client.Prove(ctx, net.DefaultResolver, h, record)
		return target.Measure, issue
	}, recheck: func(ctx context.Context, h string, until time.Time) (measurement, string) {
		target, issue := client.Recheck(ctx, net.DefaultResolver, h, until)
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

// A DNS ticket is independent of OAuth sessions and signed action URLs.
// Encode the deadline and a keyed binding to the account and exact name.
// No GitHub ID or cleartext hostname is needed in the public TXT value.
func (s *Service) record(id, host string, expiry int64) string {
	if expiry == 0 {
		return ""
	}
	stamp := binary.BigEndian.AppendUint64(nil, uint64(expiry))
	mac := hmac.New(sha256.New, s.quota.key)
	mac.Write([]byte("dns-record\x00" + id + "\x00" + host + "\x00"))
	mac.Write(stamp)
	return "qready=" + base64.RawURLEncoding.EncodeToString(mac.Sum(stamp))
}

func (s *Service) challenge(id, host, mode, nonce string, expiry int64) string {
	if mode != "" {
		host += "|" + mode
	}
	value := strconv.FormatInt(expiry, 10) + "." + nonce
	return "qready=" + value + "." + tag(s.quota.key, "proof", id+"|"+host+"|"+value)
}
func (s *Service) validChallenge(id, host, mode, token string, t time.Time) bool {
	if !strings.HasPrefix(token, "qready=") || len(token) > 120 {
		return false
	}
	parts := strings.Split(token[7:], ".")
	if len(parts) != 3 || len(parts[1]) != 22 {
		return false
	}
	exp, err := strconv.ParseInt(parts[0], 10, 64)
	return err == nil && exp > t.Unix() && exp <= t.Add(proofLife).Unix() && hmac.Equal([]byte(token), []byte(s.challenge(id, host, mode, parts[1], exp)))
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
	w.Header().Set("Access-Control-Expose-Headers", "X-QReady-Remaining, X-QReady-Verified-Until")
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
	// Tabs open before mode selection remain on the TXT-required path.
	if b.Mode != "" && b.Mode != "basic" && b.Mode != "advanced" {
		fail(400, "blocked")
		return
	}
	basic := b.Mode == "basic"
	if r.URL.Path != checkPath(session, b) {
		fail(403, "blocked")
		return
	}
	host := strings.ToLower(b.Host)
	if b.Action == "verify" && !s.validChallenge(id, host, b.Mode, b.Token, now) {
		fail(403, "expired")
		return
	}
	avail := s.quota.status(ctx, id, host, b.Token, now, b.Action == "challenge" && b.Mode == "advanced")
	if avail.Issue != "" {
		write(429, avail)
		return
	}
	if basic {
		avail.VerifiedUntil = 0
		avail.recordExpires = 0
	}
	record := s.record(id, host, avail.recordExpires)
	if b.Action == "challenge" {
		sessionEnd, _ := strconv.ParseInt(strings.Split(session, ".")[2], 10, 64)
		expiry := min(now.Add(proofLife).Unix(), sessionEnd)
		if avail.VerifiedUntil != 0 {
			expiry = min(expiry, avail.VerifiedUntil)
		} else if avail.recordExpires != 0 {
			expiry = min(expiry, avail.recordExpires)
		}
		var nonce [16]byte
		rand.Read(nonce[:])
		token := s.challenge(id, host, b.Mode, base64.RawURLEncoding.EncodeToString(nonce[:]), expiry)
		verify := checkRequest{host, true, "verify", token, b.Mode}
		url, err := s.links(checkPath(session, verify), time.Unix(expiry, 0))
		if err != nil || url == "" {
			fail(503, "paused")
			return
		}
		write(200, map[string]any{
			"challenge": token, "verifyURL": url, "expires": expiry, "remaining": avail.Remaining,
			"verifiedUntil": avail.VerifiedUntil, "record": record, "recordExpires": avail.recordExpires,
			"newRecord": avail.newRecord, "mode": b.Mode,
		})
		return
	}
	// A new signed URL and nonce are required for every measurement. Only
	// the result of the original DNS verification is reusable, never a URL.
	var measure measurement
	var reason string
	if basic {
		measure, reason = s.basic(ctx, host)
	} else if avail.VerifiedUntil != 0 {
		measure, reason = s.recheck(ctx, host, time.Unix(avail.VerifiedUntil, 0))
	} else {
		if b.Mode == "" {
			record = b.Token
		}
		if record == "" {
			fail(403, "expired")
			return
		}
		measure, reason = s.prove(ctx, host, record)
	}
	if reason != "" {
		fail(422, reason)
		return
	}
	now = s.clock()
	if ctx.Err() != nil || !s.validChallenge(id, host, b.Mode, b.Token, now) || s.account(r.Header.Get("X-QReady-Session"), now) == "" {
		fail(403, "expired")
		return
	}
	result := s.quota.take(ctx, id, host, b.Token, authorization{basic: basic, reuseUntil: avail.VerifiedUntil}, now)
	if result.Issue != "" {
		write(429, result)
		return
	}
	if !basic {
		until := result.VerifiedUntil
		if until == 0 {
			until = now.Add(ownershipWindow).Unix()
		}
		w.Header().Set("X-QReady-Verified-Until", strconv.FormatInt(until, 10))
	}
	w.Header().Set("X-QReady-Remaining", strconv.Itoa(result.Remaining))
	write(200, measure(ctx, b.Mode == "advanced"))
}
