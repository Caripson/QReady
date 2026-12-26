package client

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"net"
	"slices"
	"strings"
	"time"

	"golang.org/x/crypto/ocsp"
)

// A fixed set of verified-client configurations, always on the same pinned
// endpoint. No user-controlled versions, ports, suites, HTTP or retry loop.
var profiles = [...]struct {
	name    string
	version uint16
	groups  []tls.CurveID
}{
	{"X25519MLKEM768", tls.VersionTLS13, []tls.CurveID{tls.X25519MLKEM768}},
	{"SecP256r1MLKEM768", tls.VersionTLS13, []tls.CurveID{tls.SecP256r1MLKEM768}},
	{"SecP384r1MLKEM1024", tls.VersionTLS13, []tls.CurveID{tls.SecP384r1MLKEM1024}},
	{"classic13", tls.VersionTLS13, []tls.CurveID{tls.X25519, tls.CurveP256, tls.CurveP384, tls.CurveP521}},
	{"classic12", tls.VersionTLS12, []tls.CurveID{tls.X25519, tls.CurveP256, tls.CurveP384, tls.CurveP521}},
}

type profile struct {
	ID          string `json:"id"`
	Status      string `json:"status"`
	Protocol    string `json:"protocol"`
	Group       string `json:"group"`
	Cipher      string `json:"cipher"`
	ALPN        string `json:"alpn"`
	Certificate string `json:"certificate"`
	Retry       bool   `json:"retry"`
	Sent        int    `json:"sent"`
	Received    int    `json:"received"`
	Millis      int64  `json:"ms"`
}

type extended struct {
	Profiles         []profile `json:"profiles"`
	NameMatch        string    `json:"nameMatch"`
	CertificateBytes int       `json:"certificateBytes"`
	Ordered          bool      `json:"ordered"`
	AnchorSent       bool      `json:"anchorSent"`
	Extra            int       `json:"extra"`
	Missing          int       `json:"missing"`
	OCSP             string    `json:"ocsp"`
}

// Count transport bytes until HandshakeContext returns, without saving any
// packet, certificate, IP address or raw error string to a report.
type meteredConn struct {
	net.Conn
	sent, received int
}

func (c *meteredConn) Read(p []byte) (int, error) {
	n, err := c.Conn.Read(p)
	c.received += n
	return n, err
}
func (c *meteredConn) Write(p []byte) (int, error) {
	n, err := c.Conn.Write(p)
	c.sent += n
	return n, err
}

type exchange struct {
	state          tls.ConnectionState
	remote         net.Addr
	tcp, handshake time.Duration
	sent, received int
}

func negotiate(ctx context.Context, address string, cfg *tls.Config) (exchange, error) {
	start := time.Now()
	d := net.Dialer{Timeout: 7 * time.Second, FallbackDelay: -1}
	raw, err := d.DialContext(ctx, "tcp", address)
	dialed := time.Now()
	x := exchange{tcp: dialed.Sub(start)}
	if err != nil {
		return x, err
	}
	defer raw.Close()
	wire := &meteredConn{Conn: raw}
	conn := tls.Client(wire, cfg)
	err = conn.HandshakeContext(ctx)
	x.handshake = time.Since(dialed)
	x.sent, x.received = wire.sent, wire.received
	if err != nil {
		return x, err
	}
	x.state = conn.ConnectionState()
	x.remote = raw.RemoteAddr()
	// Bound close_notify as well as the handshake itself.
	_ = raw.SetWriteDeadline(time.Now().Add(100 * time.Millisecond))
	_ = conn.Close()
	return x, nil
}

func (x exchange) observation(id string, err error, first *x509.Certificate) profile {
	p := profile{ID: id, Sent: x.sent, Received: x.received, Millis: (x.tcp + x.handshake).Milliseconds()}
	if err != nil {
		var cert *tls.CertificateVerificationError
		var op *net.OpError
		var netErr net.Error
		switch {
		case errors.As(err, &cert):
			p.Status = "certificate"
		case errors.Is(err, context.DeadlineExceeded) || errors.As(err, &netErr) && netErr.Timeout():
			p.Status = "timeout"
		case errors.As(err, &op) && op.Op == "remote error":
			p.Status = "alert"
		default:
			p.Status = "failed"
		}
		return p
	}
	s := x.state
	p.Status = "ok"
	p.Protocol = tls.VersionName(s.Version)
	p.Group = groupName(s.CurveID)
	p.Cipher = tls.CipherSuiteName(s.CipherSuite)
	p.ALPN = s.NegotiatedProtocol
	p.Retry = s.HelloRetryRequest
	p.Certificate = "same"
	if !first.Equal(s.PeerCertificates[0]) {
		p.Certificate = "different"
	}
	return p
}

// The default handshake alone drives the original QReady assessment.
// Independent compatibility checks are separate observations, never a
// declaration that a protocol or group is universally supported or absent.
func examine(ctx context.Context, address string, cfg *tls.Config, initial exchange) *extended {
	s := initial.state
	leaf := s.PeerCertificates[0]
	a := pathDetails(s, cfg.ServerName)
	a.Profiles = append(a.Profiles, initial.observation("default", nil, leaf))
	for i, spec := range profiles {
		budget := 2 * time.Second
		if deadline, ok := ctx.Deadline(); ok {
			budget = min(budget, (time.Until(deadline)-200*time.Millisecond)/time.Duration(len(profiles)-i))
		}
		if ctx.Err() != nil || budget < 200*time.Millisecond {
			a.Profiles = append(a.Profiles, profile{ID: spec.name, Status: "skipped"})
			continue
		}
		client := cfg.Clone()
		client.MinVersion, client.MaxVersion = spec.version, spec.version
		client.CurvePreferences = slices.Clone(spec.groups)
		client.ClientSessionCache = nil
		attempt, cancel := context.WithTimeout(ctx, budget)
		x, err := negotiate(attempt, address, client)
		cancel()
		a.Profiles = append(a.Profiles, x.observation(spec.name, err, leaf))
	}
	return a
}

func pathDetails(s tls.ConnectionState, host string) *extended {
	path := s.VerifiedChains[0]
	leaf := path[0]
	a := &extended{NameMatch: "other", Ordered: true, OCSP: staple(s.OCSPResponse, path, time.Now())}
	// crypto/tls has already validated this DNS name. Only classify the match.
	for _, name := range leaf.DNSNames {
		if strings.EqualFold(name, host) {
			a.NameMatch = "exact"
			break
		}
		if _, suffix, ok := strings.Cut(host, "."); ok && strings.EqualFold(name, "*."+suffix) {
			a.NameMatch = "wildcard"
		}
	}
	// Compare DER bytes, not subject names. Count each verified member once.
	used := make([]bool, len(path))
	previous := -1
	for _, cert := range s.PeerCertificates {
		a.CertificateBytes += len(cert.Raw)
		pos := slices.IndexFunc(path, cert.Equal)
		if pos < 0 || used[pos] {
			a.Extra++
			continue
		}
		used[pos] = true
		if pos < previous {
			a.Ordered = false
		}
		previous = pos
	}
	if len(path) > 1 {
		a.AnchorSent = used[len(path)-1]
	}
	for i := 1; i < len(path)-1; i++ {
		if !used[i] {
			a.Missing++
		}
	}
	return a
}

// Evaluate only a response supplied in this handshake. No AIA, OCSP or CRL
// URLs are followed. A missing staple is not a revocation result.
func staple(raw []byte, path []*x509.Certificate, now time.Time) string {
	if len(raw) == 0 {
		return "absent"
	}
	if len(path) < 2 {
		return "unknown"
	}
	r, err := ocsp.ParseResponseForCert(raw, path[0], path[1])
	if err != nil {
		return "invalid"
	}
	if signer := r.Certificate; signer != nil && !bytes.Equal(signer.Raw, path[1].Raw) {
		if !slices.Contains(signer.ExtKeyUsage, x509.ExtKeyUsageOCSPSigning) ||
			len(signer.UnhandledCriticalExtensions) > 0 || (signer.KeyUsage != 0 && signer.KeyUsage&x509.KeyUsageDigitalSignature == 0) ||
			now.Before(signer.NotBefore) || now.After(signer.NotAfter) {
			return "invalid"
		}
	}
	if r.ThisUpdate.IsZero() || r.ProducedAt.IsZero() || r.ProducedAt.After(now.Add(5*time.Minute)) || r.ThisUpdate.After(now.Add(5*time.Minute)) {
		return "invalid"
	}
	if r.Status == ocsp.Revoked {
		return "revoked"
	}
	if r.NextUpdate.IsZero() {
		return "unknown"
	}
	if !r.NextUpdate.After(now) || !r.NextUpdate.After(r.ThisUpdate) {
		return "stale"
	}
	if r.Status == ocsp.Good {
		return "good"
	}
	return "unknown"
}
