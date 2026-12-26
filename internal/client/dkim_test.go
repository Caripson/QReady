package client

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDKIMScope(t *testing.T) {
	for _, s := range []string{"", "..", "@", "a.*", "a._domainkey", "a..b", "ab.", "-a", "a-", "a_1", "XX\n", "x/" + strings.Repeat("x", 5), strings.Repeat("z", 64), strings.Repeat(strings.Repeat("a", 60)+".", 4) + "x"} {
		if _, ok := dkimName("example.org", s); ok {
			t.Errorf("accepted selector %q", s)
		}
	}
	for _, s := range []string{"", "[::1]", "127.0.0.1", "*.example.org", "mail.local", "single", "a.localhost", "example.com:25", "x@y.com"} {
		if _, ok := dkimName(s, "key"); ok {
			t.Errorf("accepted domain %q", s)
		}
	}
	if n, ok := dkimName("Example.ORG", "Mail-1.2026"); !ok || n != "mail-1.2026._domainkey.example.org." {
		t.Fatal(n)
	}
}

func TestDKIMQuery(t *testing.T) {
	for _, c := range []struct {
		rows  []string
		err   error
		issue string
	}{
		{nil, &net.DNSError{IsNotFound: true}, "missing"},
		{nil, errors.New("temporary problem"), "dns"},
		{nil, context.DeadlineExceeded, "dns"},
		{nil, nil, "missing"},
		{make([]string, 9), nil, "ambiguous"},
		{[]string{strings.Repeat("x", 8193)}, nil, "size"},
		{[]string{strings.Repeat("x", 8192), strings.Repeat("x", 8192), "x"}, nil, "size"},
		{[]string{"v=DKIM1; p=", "p=abc"}, nil, ""},
	} {
		r := queryDKIM(context.Background(), "mail._domainkey.example.org.", func(context.Context, string) ([]string, error) { return c.rows, c.err })
		if r.Issue != c.issue || r.ObservedAt == "" || (c.issue != "" && len(r.Records) > 0) || (c.issue == "" && len(r.Records) != 2) {
			t.Errorf("unexpected result %q", r.Issue)
		}
	}
}

func TestDKIMAPI(t *testing.T) {
	const addr = "127.0.0.1:4173"
	const orig = "http://" + addr
	const good = `{"host":"example.org","selectors":["s1"],"authorized":true}`
	calls := 0
	h := dkimAPI(addr, func(ctx context.Context, name string) ([]string, error) {
		calls++
		if _, ok := ctx.Deadline(); !ok || name != "s1._domainkey.example.org." {
			t.Fatal(name)
		}
		return []string{"p="}, nil
	})
	run := func(method, origin, body string, want int) {
		req := httptest.NewRequest(method, orig+"/QReady/api/dkim", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", origin)
		rr := httptest.NewRecorder()
		h.ServeHTTP(rr, req)
		if rr.Code != want || rr.Header().Get("Cache-Control") != "no-store" {
			t.Fatal(rr.Code)
		}
		if want == http.StatusOK && (!strings.Contains(rr.Body.String(), `"records":["p="]`) || strings.Contains(rr.Body.String(), "example.org")) {
			t.Fatal("unexpected response")
		}
	}
	run("GET", orig, good, 403)
	run("POST", "", good, 403)
	run("POST", "https://example.org", good, 403)
	for _, bad := range []string{strings.Replace(good, "true", "false", 1), good + good, strings.Replace(good, "s1", "*", 1), strings.Replace(good, "s1", `s1","s2","s3","s4`, 1), strings.Replace(good, "s1", `s1","S1`, 1), strings.Replace(good, "s1", "", 1), strings.Replace(good, "s1", strings.Repeat("b", 1024), 1), strings.Replace(good, "host", "address", 1)} {
		run("POST", orig, bad, 400)
	}
	if calls != 0 {
		t.Fatal("unapproved request")
	}
	run("POST", orig, good, 200)
	run("POST", orig, good, 429)
	if calls != 1 {
		t.Fatal("exactly one lookup expected")
	}
}
