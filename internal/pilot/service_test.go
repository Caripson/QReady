package pilot

import (
	"context"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type roundTrip func(*http.Request) (*http.Response, error)

func (rt roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return rt(r) }
func TestHostedContract(t *testing.T) {
	store := new(memoryStore)
	code := "temporary-code"
	user := int64(773321)
	var exchanges, lookups, dials, rechecks int
	auth := GitHub{ClientID: "example", Secret: "test", Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
		var body string
		switch r.URL.String() {
		case "https://github.com/login/oauth/access_token":
			if r.Method != "POST" || r.PostFormValue("code") != code || r.PostFormValue("redirect_uri") != callback {
				t.Fatal("oauth")
			}
			exchanges++
			body = `{"access_token":"sensitive-marker","token_type":"bearer","scope":""}`
		case "https://api.github.com/user":
			if r.Header.Get("Authorization") != "Bearer sensitive-marker" {
				t.Fatal("oauth token")
			}
			body = fmt.Sprintf(`{"type":"User","id":%d,"login":"private-marker"}`, user)
		default:
			t.Fatal("unexpected external call")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	api, err := New(store, auth, []byte(testKey), []byte("separate-identity-key-for-test-only-000"), func(path string, until time.Time) (string, error) { return path, nil })
	if err != nil {
		t.Fatal(err)
	}
	when := baseTime
	api.clock = func() time.Time { return when }
	var publicTXT string
	approvalStart := baseTime.Add(6 * 24 * time.Hour)
	approvalEnd := approvalStart.Add(7 * 24 * time.Hour)
	api.prove = func(_ context.Context, name, record string) (measurement, string) {
		lookups++
		if record == "" || record != publicTXT {
			return nil, "proof"
		}
		return func(_ context.Context, advanced bool) any {
			if !advanced {
				t.Fatal("missing extended measurements")
			}
			dials++
			return map[string]string{"scope": "tls"}
		}, ""
	}
	api.recheck = func(_ context.Context, name string, until time.Time) (measurement, string) {
		rechecks++
		if name != "permitted.example.com" || !until.Equal(approvalEnd) {
			t.Fatal("unexpected retest scope or extended deadline")
		}
		return func(_ context.Context, advanced bool) any {
			if !advanced {
				t.Fatal("missing extended measurements")
			}
			dials++
			return map[string]string{"scope": "tls"}
		}, ""
	}
	post := func(path, token, body string, want int) map[string]any {
		if path == "/check" {
			var data checkRequest
			_ = json.Unmarshal([]byte(body), &data)
			path = checkPath(token, data)
		}
		r := httptest.NewRequest("POST", path, strings.NewReader(body))
		r.Header.Set("Origin", Pages)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-QReady-Session", token)
		w := httptest.NewRecorder()
		api.ServeHTTP(w, r)
		for _, secret := range []string{"sensitive-marker", "private-marker", "permitted.example.com", code, "773321"} {
			if strings.Contains(w.Body.String(), secret) {
				t.Fatal("leak")
			}
		}
		if w.Code != want {
			t.Fatalf("%d wanted %d: %s", w.Code, want, w.Body.String())
		}
		if want == 200 && strings.Contains(body, `"action":"verify"`) {
			if w.Header().Get("X-QReady-Verified-Until") != fmt.Sprint(approvalEnd.Unix()) ||
				w.Header().Get("X-QReady-Remaining") != fmt.Sprint(weeklyMax-dials) ||
				!strings.Contains(w.Header().Get("Access-Control-Expose-Headers"), "X-QReady-Verified-Until") {
				t.Fatal("incorrect expiry or remaining quota")
			}
		}
		var data map[string]any
		if json.Unmarshal(w.Body.Bytes(), &data) != nil {
			t.Fatal("response")
		}
		return data
	}
	challenge := `{"host":"permitted.example.com","action":"challenge","authorized":true,"mode":"advanced"}`
	verify := func(proof string) string {
		return fmt.Sprintf(`{"host":"permitted.example.com","authorized":true,"action":"verify","token":%q,"mode":"advanced"}`, proof)
	}
	post("/check", "", challenge, 401)
	post("/check", "fake", challenge, 401)
	post("/session", "", `{"id":773321}`, 400)
	if exchanges != 0 || lookups != 0 {
		t.Fatal("unauthenticated work")
	}
	login := func() string {
		reply := post("/session", "", fmt.Sprintf(`{"code":%q,"verifier":%q}`, code, strings.Repeat("X", 43)), 200)
		session := reply["session"].(string)
		if reply["checkURL"] != "/check/"+digest(session) {
			t.Fatal("unbound challenge URL")
		}
		return session
	}
	token := login()
	post("/check", token+"a", challenge, 401)
	post("/check", token, strings.Replace(challenge, "true", "false", 1), 400)
	link := post("/check", token, challenge, 200)
	proof := link["challenge"].(string)
	record := link["record"].(string)
	encoded, err := base64.RawURLEncoding.DecodeString(strings.TrimPrefix(record, "qready="))
	if err != nil || len(encoded) != 40 || int64(binary.BigEndian.Uint64(encoded)) != baseTime.Add(7*24*time.Hour).Unix() ||
		link["newRecord"] != true || link["recordExpires"] != float64(baseTime.Add(7*24*time.Hour).Unix()) || strings.Contains(string(store.data), record) {
		t.Fatal("invalid DNS ticket")
	}
	path := link["verifyURL"].(string)
	if path != "/check/"+digest(token)+"/"+digest(verify(proof)) {
		t.Fatal("unbound verification URL")
	}
	post(path, token, challenge, 403)
	post("/check/"+digest(token), token, verify(proof), 403)
	post(path, token, strings.Replace(verify(proof), "permitted", "other", 1), 403)
	post("/check", token, strings.Replace(verify(proof), "permitted", "other", 1), 403)
	user++
	other := login()
	post("/check", other, verify(proof), 403)
	user--
	post("/check", token, verify(proof), 422)
	if dials != 0 || lookups != 1 || store.rev != 1 {
		t.Fatal("unproved host consumed a slot")
	}
	// The user closes the browser and waits six days for IT to add the record.
	when = approvalStart
	post("/check", token, challenge, 401)
	user++
	other = login()
	user--
	publicTXT = record

	for i := 0; i < 5; i++ {
		token = login()
		next := post("/check", token, challenge, 200)
		if i > 0 && int64(next["verifiedUntil"].(float64)) != approvalEnd.Unix() {
			t.Fatal("returning account asked for another TXT record")
		}
		if i == 0 && next["verifiedUntil"] != float64(0) {
			t.Fatal("unconfirmed domain")
		}
		if i == 0 && (next["record"] != record || next["recordExpires"] != link["recordExpires"] || next["newRecord"] != false) {
			t.Fatal("fresh login changed the pending TXT value")
		}
		if i > 0 && (next["record"] != "" || next["recordExpires"] != float64(0)) {
			t.Fatal("retest unexpectedly issued a TXT record")
		}
		if next["challenge"] == proof {
			t.Fatal("reused a signed action")
		}
		proof = next["challenge"].(string)
		post("/check", token, verify(proof), 200)
		if i == 0 {
			publicTXT = "" // The user removed the TXT record.
			ledger, _, _ := store.Load(context.Background())
			if len(ledger.Pending) != 0 || len(ledger.Entries) != 1 {
				t.Fatal("a completed verification must replace its pending ticket")
			}
			when = when.Add(2 * time.Minute)
			if x := post("/check", other, challenge, 200); x["verifiedUntil"] != float64(0) || x["record"] == record {
				t.Fatal("approval crossed accounts")
			}
			if x := post("/check", token, strings.Replace(challenge, "permitted", "sub.permitted", 1), 200); x["verifiedUntil"] != float64(0) || x["record"] == record {
				t.Fatal("approval crossed hosts")
			}
			before := store.rev
			post("/check", token, verify(proof), 429)
			if lookups != 2 || dials != 1 || store.rev != before {
				t.Fatal("replayed link reached the network or consumed another slot")
			}
		}
	}
	if post("/check", token, challenge, 429)["issue"] != "weekly" || dials != 5 || rechecks != 4 || lookups != 2 {
		t.Fatal("per-account limit")
	}
	when = when.Add(11 * time.Minute)
	post("/check", other, verify(proof), 403)
	when = when.Add(10 * time.Minute)
	post("/check", other, challenge, 401)
}

func TestBasicAndAdvancedStaySeparate(t *testing.T) {
	store := new(memoryStore)
	s, err := New(store, GitHub{ClientID: "example", Secret: "example"}, []byte(testKey), []byte("separate-identity-key-for-test-only-000"), func(path string, until time.Time) (string, error) { return path, nil })
	if err != nil {
		t.Fatal(err)
	}
	when := baseTime
	s.clock = func() time.Time { return when }
	id := s.quota.account(501)
	token := s.session(id, when.Add(life).Unix())
	const host = "permitted.example.com"
	var public string
	var basic, advanced, txt int
	s.basic = func(_ context.Context, name string) (measurement, string) {
		if name != host {
			t.Fatal(name)
		}
		return func(_ context.Context, deep bool) any {
			if deep {
				t.Fatal("basic test switched to advanced")
			}
			basic++
			return map[string]string{"scope": "tls"}
		}, ""
	}
	run := func(_ context.Context, deep bool) any {
		if !deep {
			t.Fatal("wrong variant")
		}
		advanced++
		return map[string]string{"scope": "tls"}
	}
	s.prove = func(_ context.Context, name, record string) (measurement, string) {
		txt++
		if name != host || record == "" || record != public {
			return nil, "proof"
		}
		return run, ""
	}
	s.recheck = func(_ context.Context, name string, until time.Time) (measurement, string) {
		if name != host || !until.Equal(baseTime.Add(ownershipWindow)) {
			t.Fatal("wrong approval")
		}
		return run, ""
	}
	post := func(mode, proof string, want int) map[string]any {
		b := checkRequest{Host: host, Authorized: true, Mode: mode, Action: "challenge"}
		if proof != "" {
			b.Token = proof
			b.Action = "verify"
		}
		raw, _ := json.Marshal(b)
		r := httptest.NewRequest(http.MethodPost, checkPath(token, b), strings.NewReader(string(raw)))
		r.Header.Set("X-QReady-Session", token)
		r.Header.Set("Origin", Pages)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		s.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%v %v want %v", mode, w.Code, want)
		}
		if mode == "basic" && w.Header().Get("X-QReady-Verified-Until") != "" {
			t.Fatal("exposed approval on basic check")
		}
		var out map[string]any
		if json.Unmarshal(w.Body.Bytes(), &out) != nil {
			t.Fatal("invalid reply")
		}
		return out
	}
	post("unsupported", "", 400)
	b := post("basic", "", 200)
	if b["record"] != "" || b["verifiedUntil"] != float64(0) || store.rev != 0 {
		t.Fatal("basic reserved a TXT record")
	}
	first := b["challenge"].(string)
	post("advanced", first, 403)
	post("basic", first, 200)
	post("basic", first, 429)
	if basic != 1 || txt != 0 || advanced != 0 {
		t.Fatal("unexpected work")
	}
	pending := post("advanced", "", 200)
	if pending["record"] == "" || pending["verifiedUntil"] != float64(0) || pending["remaining"] != float64(4) {
		t.Fatal("basic granted DNS permission")
	}
	proof := pending["challenge"].(string)
	post("basic", proof, 403)
	post("advanced", proof, 422)
	post("basic", post("basic", "", 200)["challenge"].(string), 200)
	if next := post("advanced", "", 200); next["record"] != pending["record"] || next["newRecord"] != false {
		t.Fatal("basic overwrote pending ticket")
	}
	public = pending["record"].(string)
	post("advanced", proof, 200)
	public = ""
	when = when.Add(2 * time.Minute)
	post("basic", post("basic", "", 200)["challenge"].(string), 200)
	post("advanced", post("advanced", "", 200)["challenge"].(string), 200)
	for _, mode := range []string{"basic", "advanced"} {
		if post(mode, "", 429)["issue"] != "weekly" {
			t.Fatal("not a shared quota")
		}
	}
	if basic != 3 || advanced != 2 || txt != 2 {
		t.Fatal("unexpected measurements", basic, advanced, txt)
	}
	l, _, _ := store.Load(context.Background())
	// The last two measurements crossed UTC midnight, not a weekly reset.
	if len(l.Entries) != 5 || len(l.Pending) != 0 || l.DayCount != 2 || l.MonthCount != 5 {
		t.Fatal("quota drift")
	}
}
