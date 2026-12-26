package client

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReimportEvidence(t *testing.T) {
	file := filepath.Join(t.TempDir(), "input.json")
	check := func(r report, want bool) {
		t.Helper()
		data, err := json.Marshal(r)
		if err != nil {
			t.Fatal(err)
		}
		if os.WriteFile(file, data, 0600) != nil {
			t.Fatal("write test")
		}
		_, err = readReport(file)
		if (err == nil) != want {
			t.Fatalf("%s wanted accepted=%v", r.Scope, want)
		}
	}
	check(demo(), true)
	for _, f := range []string{"metadata.json", "example.pem"} {
		r, err := inventory("../../fixtures/"+f, now())
		if err != nil {
			t.Fatal(err)
		}
		check(r, true)
		invalid := r
		invalid.Excluded = []string{"PRIVATE-MARKER"}
		check(invalid, false)
		invalid = r
		invalid.Observations[0].Value = "PRIVATE-MARKER"
		altered := build(invalid.Observations, r.MeasuredAt, r.Scope, r.Client, r.Excluded...)
		check(altered, false)
	}
	valid := func() report {
		r := demo()
		return collectedTLS(r.Client, "X25519MLKEM768", r.MeasuredAt)
	}
	check(valid(), true)
	for _, mutate := range []func(*report){
		func(r *report) { r.Client.Validation = "invalid" },
		func(r *report) { r.Client.Protocol = "TLS 1.2" },
		func(r *report) { r.Client.Group = false },
		func(r *report) { r.Client.Handshake.ALPN = "PRIVATE-MARKER" },
		func(r *report) { r.Client.Handshake.Cipher = "TLS_AES_128_GCM_SHA256" },
		func(r *report) { r.Client.Handshake.Presented = 0 },
		func(r *report) { r.Client.Handshake.TLSms = -1 },
		func(r *report) { r.Client.Chain[0].Usage = []string{"PRIVATE-MARKER"} },
		func(r *report) { r.Client.Chain[0].Key = "RSA" },
		func(r *report) { r.Client.Chain[0].Wildcards = 3000 },
		func(r *report) { r.Client.Chain[0].NotAfter = "2020-01-01T00:00:00Z" },
		func(r *report) { r.Client.Chain[0].Parameter = "PRIVATE-MARKER" },
		func(r *report) { r.Observations = append(r.Observations, r.Observations[0]) },
		func(r *report) { r.Client.Chain = nil },
		func(r *report) { r.Scope = "file" },
		func(r *report) { r.Assessments[3].Status = "verified" },
		func(r *report) { *r = collectedTLS(r.Client, "PRIVATE-MARKER", r.MeasuredAt) },
	} {
		r := valid()
		mutate(&r)
		check(r, false)
	}
	at := now()
	failed := build([]observation{{"A", "tls-group", "unknown", "agreement", "", at, "timeout"}, {"A", "tls-signature", "unknown", "signature", "", at, "timeout"}}, at, "tls", client{Group: true, Validation: "unknown", Error: "timeout"})
	check(failed, true)
	failed.Client.Error = "invalid"
	check(failed, false)
	if os.WriteFile(file, []byte(strings.Repeat("x", 5242881)), 0600) != nil {
		t.Fatal("write")
	}
	if _, err := readReport(file); err == nil {
		t.Fatal("unbounded input")
	}
}
