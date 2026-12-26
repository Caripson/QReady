package client

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
)

var errInput = errors.New("input")

func certInfo(c *x509.Certificate) client {
	key := c.PublicKeyAlgorithm.String()
	if key == "ECDSA" {
		key = "EC"
	}
	signature := "unknown"
	switch c.SignatureAlgorithm {
	case x509.SHA1WithRSA, x509.MD5WithRSA, x509.SHA256WithRSA, x509.SHA384WithRSA, x509.SHA512WithRSA, x509.SHA256WithRSAPSS, x509.SHA384WithRSAPSS, x509.SHA512WithRSAPSS:
		signature = "RSA"
	case x509.ECDSAWithSHA1, x509.ECDSAWithSHA256, x509.ECDSAWithSHA384, x509.ECDSAWithSHA512:
		signature = "ECDSA"
	case x509.PureEd25519:
		signature = "Ed25519"
	case x509.DSAWithSHA1, x509.DSAWithSHA256:
		signature = "DSA"
	}
	return client{Chain: []certDetails{describeCert(c)}, Key: key, Signature: signature, NotBefore: c.NotBefore.UTC().Format("2006-01-02T15:04:05.000Z"), NotAfter: c.NotAfter.UTC().Format("2006-01-02T15:04:05.000Z")}
}
func publicCertificate(data []byte, at string) (report, error) {
	trimmed := bytes.TrimSpace(data)
	if bytes.HasPrefix(trimmed, []byte("-----BEGIN CERTIFICATE-----")) {
		b, rest := pem.Decode(trimmed)
		if b == nil || b.Type != "CERTIFICATE" || len(bytes.TrimSpace(rest)) != 0 || len(b.Headers) != 0 || bytes.Count(data, []byte("-----BEGIN")) != 1 {
			return report{}, errInput
		}
		data = b.Bytes
	}
	cert, err := x509.ParseCertificate(data)
	if err != nil {
		return report{}, errInput
	}
	c := certInfo(cert)
	return build([]observation{{"A", "cert-key", "certificate", "key", c.Key, at, ""}, {"A", "cert-signature", "certificate", "signature", c.Signature, at, ""}}, at, "file", c, "trust", "connection"), nil
}

type metadata struct {
	Format       string
	SSH, VPN     []struct{ Use, Algorithm string }
	Dependencies []struct{ Name, Version string }
}

var versionPattern = regexp.MustCompile(`^[0-9]+(\.[0-9]+){1,3}$`)

func filteredMetadata(data []byte, at string) (report, error) {
	var m metadata
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&m) != nil || decoder.Decode(&struct{}{}) != io.EOF || m.Format != "QReady-Metadata-1" {
		return report{}, errInput
	}
	count := len(m.SSH) + len(m.VPN) + len(m.Dependencies)
	if count < 1 || count > 500 {
		return report{}, errInput
	}
	var obs []observation
	for i, group := range [][]struct{ Use, Algorithm string }{m.SSH, m.VPN} {
		for j, x := range group {
			if !slices.Contains([]string{"agreement", "signature", "symmetric", "hash"}, x.Use) || x.Algorithm == "" {
				return report{}, errInput
			}
			value := "unknown"
			if isKnown(x.Use, x.Algorithm) {
				value = x.Algorithm
			}
			id := fmt.Sprintf("%s-%d", []string{"ssh", "vpn"}[i], j+1)
			obs = append(obs, observation{"A", id, "configuration", x.Use, value, at, ""})
		}
	}
	for j, x := range m.Dependencies {
		if x.Name == "" || !versionPattern.MatchString(x.Version) || len(x.Version) > 18 {
			return report{}, errInput
		}
		name := "unknown"
		if slices.Contains([]string{"OpenSSL", "LibreSSL", "BoringSSL", "Go TLS", "OpenSSH", "WireGuard", "strongSwan"}, x.Name) {
			name = x.Name + " " + x.Version
		}
		obs = append(obs, observation{"A", fmt.Sprintf("library-%d", j+1), "component", "dependency", name, at, ""})
	}
	return build(obs, at, "inventory", client{}, "actual-use"), nil
}
func inventory(file, at string) (report, error) {
	ext := strings.ToLower(filepath.Ext(file))
	if !slices.Contains([]string{".pem", ".crt", ".cer", ".der", ".json"}, ext) {
		return report{}, errInput
	}
	limit := int64(65536)
	if ext == ".json" {
		limit = 5 * 1024 * 1024
	}
	info, err := os.Lstat(file)
	if err != nil || !info.Mode().IsRegular() || info.Size() < 1 || info.Size() > limit {
		return report{}, errInput
	}
	f, err := os.Open(file)
	if err != nil {
		return report{}, errInput
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !os.SameFile(info, st) || !st.Mode().IsRegular() {
		return report{}, errInput
	}
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil || int64(len(data)) > limit {
		return report{}, errInput
	}
	if ext == ".json" {
		return filteredMetadata(data, at)
	}
	return publicCertificate(data, at)
}

var labelPattern = regexp.MustCompile(`^[A-Za-z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$`)

func validHost(host string) bool {
	labels := strings.Split(host, ".")
	if len(host) > 253 || len(labels) < 2 || net.ParseIP(host) != nil {
		return false
	}
	for _, l := range labels {
		if !labelPattern.MatchString(l) {
			return false
		}
	}
	return strings.ContainsAny(labels[len(labels)-1], "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")
}

// One ordinary handshake, default certificate verification and no HTTP request.
func connect(ctx context.Context, address string, cfg *tls.Config) report {
	start := time.Now()
	d := net.Dialer{Timeout: 7 * time.Second, FallbackDelay: -1}
	raw, err := d.DialContext(ctx, "tcp", address)
	dialed := time.Now()
	var conn *tls.Conn
	if err == nil {
		defer raw.Close()
		conn = tls.Client(raw, cfg)
		err = conn.HandshakeContext(ctx)
	}
	ready := time.Now()
	at := now()
	if err != nil {
		reason, validation := "failed", "unknown"
		detail := "connect"
		var verify *tls.CertificateVerificationError
		var netErr net.Error
		if errors.As(err, &verify) {
			reason = "invalid"
			validation = "invalid"
			detail = "invalid"
			var name x509.HostnameError
			var invalid x509.CertificateInvalidError
			var trust x509.UnknownAuthorityError
			if errors.As(err, &name) {
				detail = "hostname"
			} else if errors.As(err, &trust) {
				detail = "authority"
			} else if errors.As(err, &invalid) && invalid.Reason == x509.Expired {
				detail = "validity"
			}
		} else if errors.Is(err, context.DeadlineExceeded) || errors.As(err, &netErr) && netErr.Timeout() {
			reason = "timeout"
			detail = "timeout"
		}
		return build([]observation{{"A", "tls-group", "unknown", "agreement", "", at, reason}, {"A", "tls-signature", "unknown", "signature", "", at, reason}}, at, "tls", client{Group: true, Validation: validation, Error: detail})
	}
	defer conn.Close()
	s := conn.ConnectionState()
	c := sessionInfo(s, conn.RemoteAddr(), dialed.Sub(start), ready.Sub(dialed))
	group := s.CurveID.String()
	switch s.CurveID {
	case tls.CurveP256:
		group = "P-256"
	case tls.CurveP384:
		group = "P-384"
	case tls.CurveP521:
		group = "P-521"
	}
	if s.CurveID == 0 {
		group = ""
	}
	return collectedTLS(c, group, at)
}
func collectedTLS(c client, group, at string) report {
	reason := ""
	if group == "" {
		reason = "unmeasured"
	}
	obs := []observation{{"A", "tls-group", "session", "agreement", group, at, reason}, {"A", "tls-signature", "certificate", "signature", c.Signature, at, ""}}
	cipher := c.Handshake.Cipher
	for _, x := range []string{"AES_128_GCM", "AES_256_GCM", "CHACHA20_POLY1305"} {
		if strings.Contains(cipher, x) {
			obs = append(obs, observation{"A", "session-cipher", "session", "symmetric", strings.ReplaceAll(x, "_", "-"), at, ""})
		}
	}
	for _, x := range []string{"256", "384"} {
		if strings.HasSuffix(cipher, "_SHA"+x) {
			obs = append(obs, observation{"A", "session-hash", "session", "hash", "SHA-" + x, at, ""})
		}
	}
	return build(obs, at, "tls", c)
}
