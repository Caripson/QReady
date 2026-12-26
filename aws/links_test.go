package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"testing"
	"time"
)

// Verify one AWS canned policy with the corresponding ephemeral public key.
// Do not use any deployed distribution or real credentials in tests.
func TestSignedLinks(t *testing.T) {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	encoded, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatal(err)
	}
	private := base64.StdEncoding.EncodeToString(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: encoded}))
	host := "disolated.cloudfront.net"
	for _, bad := range []string{"", "localhost", "disolated.cloudfront.net.example.org", host + "/evil", host + ":443"} {
		if _, err := signedLinks(bad, "TESTKEY", private); err == nil {
			t.Fatal("untrusted distribution")
		}
	}
	for _, bad := range []string{"", "a", base64.StdEncoding.EncodeToString([]byte("not-a-key"))} {
		if _, err := signedLinks(host, "TESTKEY", bad); err == nil {
			t.Fatal("unusable signer")
		}
	}
	f, err := signedLinks(host, "TESTKEY", private)
	if err != nil {
		t.Fatal("setup", err)
	}
	path := "/check/" + strings.Repeat("a", 64)
	until := time.Unix(1900000000, 0)
	for _, bad := range []string{"/session", "/check/", path + "?", path + "/..", path + "%2f", path + "/*"} {
		if _, err := f(bad, until); err == nil {
			t.Fatal("signing oracle")
		}
	}
	for _, p := range []string{path, path + "/" + strings.Repeat("b", 64)} {
		raw, err := f(p, until)
		if err != nil {
			t.Fatal(err)
		}
		u, err := url.Parse(raw)
		if err != nil {
			t.Fatal(err)
		}
		q := u.Query()
		if u.Host != host || u.Scheme != "https" || u.Path != p || len(q) != 4 || q.Get("Hash-Algorithm") != "SHA256" || q.Get("Key-Pair-Id") != "TESTKEY" || q.Get("Expires") != strconv.FormatInt(until.Unix(), 10) {
			t.Fatal("unsigned or malformed")
		}
		sig, err := base64.StdEncoding.DecodeString(strings.NewReplacer("-", "+", "_", "=", "~", "/").Replace(q.Get("Signature")))
		if err != nil {
			t.Fatal(err)
		}
		verify := func(link string, exp int64) bool {
			data := fmt.Sprintf(`{"Statement":[{"Resource":"https://%s%s","Condition":{"DateLessThan":{"AWS:EpochTime":%d}}}]}`, host, link, exp)
			sum := sha256.Sum256([]byte(data))
			return ecdsa.VerifyASN1(&key.PublicKey, sum[:], sig)
		}
		if !verify(p, until.Unix()) || verify(p+"x", until.Unix()) || verify(p, until.Unix()+1) {
			t.Fatal("policy mismatch")
		}
	}
}
