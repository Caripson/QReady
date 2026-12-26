package client

import (
	"context"
	"net/netip"
	"testing"
)

type fakeDNS struct {
	txt   string
	ips   [][]string
	calls int
}

func (f *fakeDNS) LookupTXT(_ context.Context, s string) ([]string, error) {
	if s != "_qready.own.example.org." {
		return nil, errInput
	}
	return []string{f.txt}, nil
}
func (f *fakeDNS) LookupNetIP(_ context.Context, network, host string) ([]netip.Addr, error) {
	if network != "ip" || host != "own.example.org." || len(f.ips) <= f.calls {
		return nil, errInput
	}
	var out []netip.Addr
	for _, s := range f.ips[f.calls] {
		out = append(out, netip.MustParseAddr(s))
	}
	f.calls++
	return out, nil
}
func TestProve(t *testing.T) {
	a, b := "93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"
	for _, tc := range []struct {
		txt   string
		ips   [][]string
		issue string
	}{
		{"wrong", nil, "proof"}, {"token", nil, "dns"},
		{"token", [][]string{{a}, {b}}, "blocked"},
		{"token", [][]string{{a}, {a, "10.0.0.5"}}, "blocked"},
		{"token", [][]string{{b, "fe80::2"}, {b}}, "blocked"},
		{"token", [][]string{{b, a}, {a, b}}, ""},
	} {
		r := &fakeDNS{txt: tc.txt, ips: tc.ips}
		v, s := Prove(context.Background(), r, "own.example.org", "token")
		if s != tc.issue || (s == "" && v.address.String() != a) || (s == "proof" && r.calls != 0) {
			t.Fatal(v, s)
		}
	}
}
