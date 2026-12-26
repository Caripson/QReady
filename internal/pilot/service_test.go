package pilot

import (
	"context"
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
	var exchanges, lookups, dials int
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
	verified := false
	api.prove = func(_ context.Context, name, token string) (func(context.Context) any, string) {
		lookups++
		if !verified {
			return nil, "proof"
		}
		return func(context.Context) any { dials++; return map[string]string{"scope": "tls"} }, ""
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
		var data map[string]any
		if json.Unmarshal(w.Body.Bytes(), &data) != nil {
			t.Fatal("response")
		}
		return data
	}
	challenge := `{"host":"permitted.example.com","action":"challenge","authorized":true}`
	verify := func(proof string) string {
		return fmt.Sprintf(`{"host":"permitted.example.com","authorized":true,"action":"verify","token":%q}`, proof)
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
	if dials != 0 || lookups != 1 || store.rev != 0 {
		t.Fatal("unproved host consumed a slot")
	}
	verified = true
	for i := 0; i < 5; i++ {
		token = login()
		proof = post("/check", token, challenge, 200)["challenge"].(string)
		post("/check", token, verify(proof), 200)
		if i == 0 {
			post("/check", token, verify(proof), 429)
			if lookups != 2 || dials != 1 || store.rev != 1 {
				t.Fatal("replayed link reached the network or consumed another slot")
			}
		}
	}
	if post("/check", token, challenge, 429)["issue"] != "weekly" || dials != 5 {
		t.Fatal("per-account limit")
	}
	when = when.Add(11 * time.Minute)
	post("/check", other, verify(proof), 403)
	when = when.Add(10 * time.Minute)
	post("/check", other, challenge, 401)
}
