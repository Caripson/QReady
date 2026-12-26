package client

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
)

func TestScopeGuard(t *testing.T) {
	for _, bad := range []string{"127.0.0.1", "169.254.169.254", "10.0.0.1", "172.16.0.2", "192.0.2.1", "100.64.0.1", "224.2.0.1", "::1", "fc00::1", "fe80::a", "::ffff:127.0.0.1", "2001:db8::1", "2002::1", "64:ff9b::1", "3fff::1"} {
		if publicAddress(netip.MustParseAddr(bad)) {
			t.Error("allowed non-public address", bad)
		}
	}
	ip := netip.MustParseAddr("93.184.216.34")
	if !publicAddress(ip) {
		t.Error("public address")
	}
	for _, bad := range []string{"https://example.com", "foo.local", "metadata.google.internal", "example.invalid", "my.site:80", "foo.lan", "1.2.3.4", "foo.onion", "[::1]", "bad@host.net", "a.b%00", "foo.test", "example.com/path"} {
		if !blockedHost(bad) {
			t.Error("invalid name", bad)
		}
	}
	if !blockedAnswers([]netip.Addr{ip, netip.MustParseAddr("::1")}) || !blockedAnswers(nil) {
		t.Error("must check all DNS results")
	}
}
func TestLocalAPI(t *testing.T) {
	host := "127.0.0.1:4173"
	called := 0
	h := api(host, func(ctx context.Context, s string) (report, string) { called++; return demo(), "" })
	for _, tc := range []struct {
		origin, body string
		code         int
	}{
		{"https://malicious.invalid", `{"host":"demo.example.com","authorized":true}`, 403},
		{"http://" + host, `{"host":"127.0.0.1","authorized":true}`, 400},
		{"http://" + host, `{"host":"demo.example.com","authorized":false}`, 400},
		{"http://" + host, `{"host":"demo.example.com","authorized":true,"urls":["x"]}`, 400},
		{"http://" + host, `{"host":"demo.example.com","authorized":true}`, 200},
		{"http://" + host, `{"host":"demo.example.com","authorized":true}`, 429},
	} {
		r := httptest.NewRequest(http.MethodPost, "http://"+host+"/QReady/api/check", strings.NewReader(tc.body))
		r.Header.Set("Origin", tc.origin)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != tc.code {
			t.Fatal(w.Code, tc.code)
		}
		if strings.Contains(w.Body.String(), "demo.example.com") {
			t.Fatal("hostname leaked")
		}
	}
	if called != 1 {
		t.Fatal("unexpected measurement")
	}
}
