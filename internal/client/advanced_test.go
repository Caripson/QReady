package client

import (
	"context"
	"crypto"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"golang.org/x/crypto/ocsp"
)

func TestVerifiedCompatibility(t *testing.T) {
	var attempts, requests atomic.Int32
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { requests.Add(1) }))
	srv.Config.ConnState = func(_ net.Conn, state http.ConnState) {
		if state == http.StateNew {
			attempts.Add(1)
		}
	}
	srv.EnableHTTP2 = true
	srv.TLS = &tls.Config{MinVersion: tls.VersionTLS12}
	srv.StartTLS()
	defer srv.Close()
	pool := x509.NewCertPool()
	pool.AddCert(srv.Certificate())
	cfg := &tls.Config{RootCAs: pool, ServerName: "example.com", MinVersion: tls.VersionTLS12, NextProtos: []string{"h2", "http/1.1"}}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	addr := srv.Listener.Addr().String()
	basic := connectWithDetails(ctx, addr, cfg, false)
	if attempts.Load() != 1 || basic.Client.Advanced != nil || basic.Client.Validation != "valid" {
		t.Fatal("basic test was not a single normal handshake")
	}
	r := connectWithDetails(ctx, addr, cfg, true)
	details := r.Client.Advanced
	if details == nil || attempts.Load() != 7 || requests.Load() != 0 || len(details.Profiles) != 6 {
		t.Fatal("unexpected number of TLS or HTTP connections")
	}
	if details.NameMatch != "exact" || !details.Ordered || details.Extra != 0 || details.Missing != 0 || details.CertificateBytes != len(srv.Certificate().Raw) || details.OCSP != "absent" {
		t.Fatal("certificate path analysis", details)
	}
	for i, p := range details.Profiles {
		if p.Status != "ok" || p.Sent <= 0 || p.Received < details.CertificateBytes || p.ALPN != "h2" || p.Certificate != "same" || p.Cipher == "" {
			t.Fatal(p)
		}
		if i >= 1 && i <= 3 && (p.Group != profiles[i-1].name || p.Protocol != "TLS 1.3") {
			t.Fatal("wrong hybrid group", p)
		}
		if i >= 4 && strings.Contains(p.Group, "MLKEM") || i == 5 && p.Protocol != "TLS 1.2" {
			t.Fatal("wrong compatibility profile", p)
		}
	}
	body, _ := json.Marshal(r)
	for _, value := range []string{"example.com", "127.0.0.1", "BEGIN CERTIFICATE", "qready="} {
		if strings.Contains(string(body), value) {
			t.Fatal("report retained endpoint data")
		}
	}
	if !validEvidence(r) {
		t.Fatal("cannot read own advanced report")
	}
}

func TestCompatibilityDoesNotOverstate(t *testing.T) {
	server := httptest.NewUnstartedServer(nil)
	server.Config.ErrorLog = log.New(io.Discard, "", 0)
	server.TLS = &tls.Config{CurvePreferences: []tls.CurveID{tls.X25519}, MinVersion: tls.VersionTLS13}
	server.StartTLS()
	defer server.Close()
	roots := x509.NewCertPool()
	roots.AddCert(server.Certificate())
	cfg := &tls.Config{RootCAs: roots, ServerName: "example.com"}
	r := connectWithDetails(context.Background(), server.Listener.Addr().String(), cfg, true)
	if r.Client.Advanced == nil {
		t.Fatal("no baseline")
	}
	for i, p := range r.Client.Advanced.Profiles {
		if i == 0 || i == 4 {
			if p.Status != "ok" || p.Group != "X25519" {
				t.Fatal(p)
			}
		} else if p.Status != "alert" || p.Cipher != "" || p.Protocol != "" || p.Group != "" {
			t.Fatal(p)
		}
	}
	bad := cfg.Clone()
	bad.ServerName = "wrong.invalid"
	r = connectWithDetails(context.Background(), server.Listener.Addr().String(), bad, true)
	if r.Client.Advanced != nil || r.Client.Validation != "invalid" {
		t.Fatal("continued after baseline certificate error")
	}
	x := exchange{}
	if p := x.observation("classic13", context.DeadlineExceeded, nil); p.Status != "timeout" {
		t.Fatal(p)
	}
}

func TestPathAndStatus(t *testing.T) {
	ca := &x509.Certificate{Raw: []byte{1}}
	mid := &x509.Certificate{Raw: []byte{2}}
	leaf := &x509.Certificate{Raw: []byte{3}, DNSNames: []string{"*.example.org"}}
	chain := []*x509.Certificate{leaf, mid, ca}
	s := tls.ConnectionState{VerifiedChains: [][]*x509.Certificate{chain}, PeerCertificates: []*x509.Certificate{leaf, ca, mid, mid}, OCSPResponse: []byte{0}}
	a := pathDetails(s, "own.example.org")
	if a.NameMatch != "wildcard" || a.Ordered || a.Extra != 1 || a.Missing != 0 || !a.AnchorSent || a.OCSP != "invalid" {
		t.Fatal(a)
	}
	leaf.DNSNames = append(leaf.DNSNames, "OWN.EXAMPLE.ORG")
	s.PeerCertificates = []*x509.Certificate{leaf}
	a = pathDetails(s, "own.example.org")
	if a.NameMatch != "exact" || !a.Ordered || a.Extra != 0 || a.Missing != 1 || a.AnchorSent {
		t.Fatal(a)
	}
}

func TestSignedOCSP(t *testing.T) {
	srv := httptest.NewTLSServer(nil)
	defer srv.Close()
	c := srv.Certificate()
	chain := []*x509.Certificate{c, c}
	now := time.Now().UTC().Truncate(time.Second)
	for _, tc := range []struct {
		status int
		next   time.Duration
		want   string
	}{{ocsp.Good, time.Hour, "good"}, {ocsp.Good, -time.Minute, "stale"}, {ocsp.Revoked, time.Hour, "revoked"}, {ocsp.Unknown, time.Hour, "unknown"}} {
		template := ocsp.Response{Status: tc.status, SerialNumber: c.SerialNumber, ThisUpdate: now.Add(-time.Hour), NextUpdate: now.Add(tc.next), RevokedAt: now.Add(-time.Hour)}
		raw, err := ocsp.CreateResponse(c, c, template, srv.TLS.Certificates[0].PrivateKey.(crypto.Signer))
		if err != nil {
			t.Fatal(err)
		}
		if got := staple(raw, chain, now); got != tc.want {
			t.Fatal(got, tc.want)
		}
	}
}
