package client

import (
	"context"
	"crypto/tls"
	"net"
	"net/netip"
	"slices"
	"time"
)

// DNS allows testing the hosted path with an isolated resolver.
type DNS interface {
	LookupTXT(context.Context, string) ([]string, error)
	LookupNetIP(context.Context, string, string) ([]netip.Addr, error)
}

func PublicName(h string) bool { return !blockedHost(h) }

// Target can only be obtained through successful proof and address checks.
type Target struct {
	host    string
	address netip.Addr
	elapsed time.Duration
}

func Prove(ctx context.Context, resolver DNS, host, token string) (Target, string) {
	if blockedHost(host) || token == "" {
		return Target{}, "blocked"
	}
	start := time.Now()
	names, err := resolver.LookupTXT(ctx, "_qready."+host+".")
	if err != nil || len(names) > 32 || !slices.Contains(names, token) {
		return Target{}, "proof"
	}
	var first []netip.Addr
	for i := 0; i < 2; i++ {
		answers, err := resolver.LookupNetIP(ctx, "ip", host+".")
		if err != nil {
			return Target{}, "dns"
		}
		if blockedAnswers(answers) {
			return Target{}, "blocked"
		}
		ips := slices.Clone(answers)
		slices.SortFunc(ips, netip.Addr.Compare)
		ips = slices.Compact(ips)
		if i == 0 {
			first = ips
		} else if !slices.Equal(first, ips) {
			return Target{}, "blocked"
		}
	}
	return Target{host, first[0], time.Since(start)}, ""
}

// No HTTP or redirects. Never pass a DNS name to the network dialer.
func (target Target) Measure(ctx context.Context) any {
	if blockedHost(target.host) || !publicAddress(target.address) {
		return nil
	}
	r := connect(ctx, net.JoinHostPort(target.address.String(), "443"), &tls.Config{ServerName: target.host, MinVersion: tls.VersionTLS12, NextProtos: []string{"h2", "http/1.1"}})
	if r.Client.Handshake != nil {
		r.Client.Handshake.DNSms = target.elapsed.Milliseconds()
	}
	return r
}
