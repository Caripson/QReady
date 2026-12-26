package client

import (
	"context"
	"net/netip"
	"testing"
	"time"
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

func TestRecheckAlwaysResolvesPublicAddresses(t *testing.T) {
	a, b := "93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"
	for _, tc := range []struct {
		ttl  time.Duration
		ips  [][]string
		want string
	}{
		{-time.Second, nil, "blocked"},
		{time.Minute, [][]string{{a}, {b}}, "blocked"},
		{time.Minute, [][]string{{a}, {"10.0.0.2"}}, "blocked"},
		{time.Minute, [][]string{{b}, {"::1"}}, "blocked"},
		{time.Minute, [][]string{{b, a}, {a, b}}, ""},
	} {
		f := &fakeDNS{ips: tc.ips}
		v, issue := Recheck(context.Background(), f, "own.example.org", time.Now().Add(tc.ttl))
		if issue != tc.want || f.calls != len(tc.ips) || issue == "" && v.address.String() != a {
			t.Fatal(v, issue, f.calls)
		}
	}
}

func TestBasicResolutionCannotGrantExtraChecks(t *testing.T) {
	a := "93.184.216.34"
	for _, tc := range []struct {
		ips  [][]string
		want string
	}{
		{[][]string{{a}, {a}}, ""},
		{[][]string{{a, "10.0.0.1"}}, "blocked"},
		{[][]string{{a}, {"::1"}}, "blocked"},
		{[][]string{{a}, {"93.184.216.35"}}, "blocked"},
	} {
		f := &fakeDNS{ips: tc.ips}
		v, issue := Basic(context.Background(), f, "own.example.org")
		if issue != tc.want || v.verified || f.calls != len(tc.ips) {
			t.Fatal(v, issue)
		}
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		if v.Measure(ctx, true) != nil {
			t.Fatal("basic escalated to extended")
		}
	}
}
