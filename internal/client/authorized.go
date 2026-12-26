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

// A Target holds one pinned public address. Only verified targets allow extra diagnostics.
type Target struct {
	host     string
	address  netip.Addr
	elapsed  time.Duration
	verified bool
}

func Basic(ctx context.Context, resolver DNS, host string) (Target, string) {
	if blockedHost(host) {
		return Target{}, "blocked"
	}
	return resolvePublic(ctx, resolver, host, time.Now(), false)
}

func Prove(ctx context.Context, resolver DNS, host, record string) (Target, string) {
	if blockedHost(host) || record == "" {
		return Target{}, "blocked"
	}
	start := time.Now()
	names, err := resolver.LookupTXT(ctx, "_qready."+host+".")
	if err != nil || len(names) > 32 || !slices.Contains(names, record) {
		return Target{}, "proof"
	}
	return resolvePublic(ctx, resolver, host, start, true)
}

// Recheck only follows a server-side account and hostname approval. Resolve
// from scratch for each connection, even if a TXT lookup is no longer needed.
func Recheck(ctx context.Context, resolver DNS, host string, until time.Time) (Target, string) {
	if blockedHost(host) || !time.Now().Before(until) {
		return Target{}, "blocked"
	}
	return resolvePublic(ctx, resolver, host, time.Now(), true)
}

func resolvePublic(ctx context.Context, resolver DNS, host string, start time.Time, verified bool) (Target, string) {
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
	return Target{host, first[0], time.Since(start), verified}, ""
}

// No HTTP or redirects. Never pass a DNS name to the network dialer.
func (target Target) Measure(ctx context.Context, advanced bool) any {
	if advanced && !target.verified || blockedHost(target.host) || !publicAddress(target.address) {
		return nil
	}
	r := connectWithDetails(ctx, net.JoinHostPort(target.address.String(), "443"), &tls.Config{ServerName: target.host, MinVersion: tls.VersionTLS12, NextProtos: []string{"h2", "http/1.1"}}, advanced)
	if r.Client.Handshake != nil {
		r.Client.Handshake.DNSms = target.elapsed.Milliseconds()
	}
	return r
}
