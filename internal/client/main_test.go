package client

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"net"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestDemo(t *testing.T) {
	r := demo()
	if len(r.Assessments) != 4 || r.reviewed() != 2 || r.Assessments[2].Status != "verified" || r.Assessments[3].Status != "migrate" {
		t.Fatal("demo mismatch")
	}
	for _, lang := range []string{"sv", "en"} {
		dir := filepath.Join(t.TempDir(), "Ny mapp åäö")
		if Run([]string{"demo", "--lang", lang, "--out", dir, "--cbom"}) != 0 {
			t.Fatal("demo")
		}
		if Run([]string{"demo", "--out", dir}) == 0 {
			t.Fatal("overwrite")
		}
		for _, name := range []string{"report.html", "report.json", "actions.csv", "report.cbom.json"} {
			data, err := os.ReadFile(filepath.Join(dir, name))
			if err != nil || len(data) == 0 || strings.Contains(string(data), "<script") {
				t.Fatalf("bad file %s", name)
			}
		}
	}
}
func TestLocalOnly(t *testing.T) {
	if Run([]string{"preview", "--file", "missing.pem"}) != 0 {
		t.Fatal("preview opened the file")
	}
	if Run([]string{"inventory", "--file", "../../fixtures/example.pem", "--out", t.TempDir()}) == 0 {
		t.Fatal("missing explicit confirmation")
	}
	for _, bad := range []string{"", "localhost", "127.0.0.1", "example.org:443", "https://example.org", "a.b/c", "a.b,c.d", "a b.c", "-site.example"} {
		if validHost(bad) {
			t.Fatal("must take a single DNS name")
		}
	}
	if !validHost("demo.example") {
		t.Fatal("valid hostname")
	}
	for _, name := range []string{"example.pem", "metadata.json"} {
		r, err := inventory("../../fixtures/"+name, now())
		if err != nil {
			t.Fatal(err)
		}
		b, _ := json.Marshal(r)
		for _, secret := range []string{"demo.invalid", "../fixtures", "BEGIN CERTIFICATE", "PRIVATE-MARKER"} {
			if strings.Contains(string(b), secret) {
				t.Fatal("identifier in report")
			}
		}
		if name == "metadata.json" && (len(r.Assessments) != 4 || r.reviewed() != 0) {
			t.Fatal("configuration is not a session")
		}
	}
	dir := t.TempDir()
	input := filepath.Join(dir, "bad.json")
	for _, s := range []string{`{}`, `{"format":"QReady-Metadata-1"}`, `{"format":"QReady-Metadata-1","ssh":[{"use":"hash","algorithm":"SHA-256","password":"PRIVATE-MARKER"}]}`, `{"format":"QReady-Metadata-1","ssh":[{"use":"hash","algorithm":"SHA-256"}]}{}`} {
		os.WriteFile(input, []byte(s), 0600)
		if _, err := inventory(input, now()); err == nil {
			t.Fatal("invalid input")
		}
	}
	symlink := filepath.Join(dir, "link.json")
	if os.Symlink(input, symlink) == nil {
		if _, err := inventory(symlink, now()); err == nil {
			t.Fatal("symlink")
		}
	}
}
func TestIsolatedTLS(t *testing.T) {
	for _, c := range []tls.CurveID{tls.X25519MLKEM768, tls.X25519} {
		srv := httptest.NewUnstartedServer(nil)
		srv.TLS = &tls.Config{CurvePreferences: []tls.CurveID{c}, MinVersion: tls.VersionTLS13}
		srv.StartTLS()
		roots := x509.NewCertPool()
		roots.AddCert(srv.Certificate())
		addr := srv.Listener.Addr().String()
		r := connect(context.Background(), addr, &tls.Config{RootCAs: roots, ServerName: "example.com", CurvePreferences: []tls.CurveID{c}})
		if r.Client.Validation != "valid" || r.Assessments[2].Value != c.String() {
			t.Fatalf("group %s: %#v", c, r)
		}
		invalid := connect(context.Background(), addr, &tls.Config{RootCAs: roots, ServerName: "bad.invalid"})
		if invalid.reviewed() != 0 || invalid.Client.Validation != "invalid" {
			t.Fatal("invalid accepted")
		}
		srv.Close()
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 150*time.Millisecond)
	defer cancel()
	r := connect(ctx, ln.Addr().String(), &tls.Config{ServerName: "example.com"})
	if r.reviewed() != 0 || r.Assessments[0].Reason != "timeout" {
		t.Fatal("timeout handling")
	}
}
