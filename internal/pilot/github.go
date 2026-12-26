package pilot

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const Pages = "https://caripson.github.io"
const callback = Pages + "/QReady/auth/"

var loginError = errors.New("login")
var validCode = regexp.MustCompile(`^[a-zA-Z0-9_-]{10,128}$`)
var verifier = regexp.MustCompile(`^[a-zA-Z0-9_-]{43}$`)

type GitHub struct {
	ClientID, Secret string
	Transport        http.RoundTripper
}

// Exchange a single-use PKCE code. Only the server sees the OAuth credential.
// No requested scope, no profile access beyond the public numeric account ID.
func (g GitHub) exchange(ctx context.Context, code, proof string) (int64, error) {
	if g.ClientID == "" || g.Secret == "" || !validCode.MatchString(code) || !verifier.MatchString(proof) {
		return 0, loginError
	}
	client := http.Client{Transport: g.Transport, Timeout: 4 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return loginError }}
	run := func(req *http.Request, target any) error {
		req.Header.Set("Accept", "application/json")
		req.Header.Set("User-Agent", "QReady-GitHub-Identity")
		r, err := client.Do(req)
		if err != nil {
			return loginError
		}
		defer r.Body.Close()
		if r.StatusCode != 200 || r.ContentLength > 65536 {
			return loginError
		}
		data, err := io.ReadAll(io.LimitReader(r.Body, 65537))
		if err != nil || len(data) > 65536 || json.Unmarshal(data, target) != nil {
			return loginError
		}
		return nil
	}
	form := url.Values{"client_id": {g.ClientID}, "client_secret": {g.Secret}, "code": {code}, "code_verifier": {proof}, "redirect_uri": {callback}}
	req, _ := http.NewRequestWithContext(ctx, "POST", "https://github.com/login/oauth/access_token", strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	var access struct {
		Token string `json:"access_token"`
		Scope string `json:"scope"`
		Type  string `json:"token_type"`
	}
	if run(req, &access) != nil || access.Token == "" || access.Scope != "" || !strings.EqualFold(access.Type, "bearer") {
		return 0, loginError
	}
	req, _ = http.NewRequestWithContext(ctx, "GET", "https://api.github.com/user", nil)
	req.Header.Set("Authorization", "Bearer "+access.Token)
	var profile struct {
		ID   int64  `json:"id"`
		Type string `json:"type"`
	}
	if run(req, &profile) != nil || profile.ID < 1 || profile.Type != "User" {
		return 0, loginError
	}
	return profile.ID, nil
}
