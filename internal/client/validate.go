package client

import (
	"crypto/tls"
	"reflect"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

// CLI reimport accepts only the combinations the native collector can write.
// These checks cannot authenticate the writer of a JSON file.
var certParameter = regexp.MustCompile(`^([0-9]{1,6}|P-[0-9]{3})?$`)
var sigAlgorithm = regexp.MustCompile(`^(unknown|Ed25519|Ed448|ML-DSA|SLH-DSA|RSA|ECDSA|DSA|RSA-PSS|(MD5|SHA1|SHA256|SHA384|SHA512)-RSA|SHA(256|384|512)-RSAPSS|ECDSA-SHA(1|256|384|512)|DSA-SHA(1|256))$`)
var dependencyValue = regexp.MustCompile(`^(OpenSSL|LibreSSL|BoringSSL|Go TLS|OpenSSH|WireGuard|strongSwan) [0-9]+(\.[0-9]+){1,3}$`)
var allowedUsage = strings.Fields("digitalSignature contentCommitment keyEncipherment dataEncipherment keyAgreement certSign crlSign encipherOnly decipherOnly serverAuth clientAuth codeSigning ocspSigning anyUsage")

func isKnown(use, value string) bool {
	for _, r := range rules.Rules {
		if use == r.Use && slices.Contains(r.Values, value) {
			return true
		}
	}
	return false
}
func timestamp(s string) (time.Time, bool) {
	t, err := time.Parse(time.RFC3339, s)
	return t, err == nil && strings.HasSuffix(s, "Z") && len(s) <= 30
}

func validChain(c client, at time.Time, checkDates bool) bool {
	if len(c.Chain) < 1 || len(c.Chain) > 15 {
		return false
	}
	for _, cert := range c.Chain {
		start, ok := timestamp(cert.NotBefore)
		end, ok2 := timestamp(cert.NotAfter)
		if !ok || !ok2 || end.Before(start) || checkDates && (at.Before(start) || at.After(end)) {
			return false
		}
		if !slices.Contains([]string{"RSA", "EC", "Ed25519", "Ed448", "DSA", "ML-DSA", "SLH-DSA", "unknown", "0"}, cert.Key) || !sigAlgorithm.MatchString(cert.Signature) || !certParameter.MatchString(cert.Parameter) {
			return false
		}
		if cert.DNSNames < 0 || cert.DNSNames > 200000 || cert.Wildcards < 0 || cert.Wildcards > cert.DNSNames || cert.IPNames < 0 || cert.IPNames > 200000 || cert.Version < 1 || cert.Version > 3 || cert.Usage == nil || len(cert.Usage) > 20 {
			return false
		}
		for _, u := range cert.Usage {
			if !slices.Contains(allowedUsage, u) {
				return false
			}
		}
	}
	leaf := c.Chain[0]
	family := leaf.Signature
	switch {
	case strings.Contains(family, "RSA"):
		family = "RSA"
	case strings.HasPrefix(family, "ECDSA-"):
		family = "ECDSA"
	case strings.HasPrefix(family, "DSA-"):
		family = "DSA"
	}
	return c.Signature == family && c.Key == leaf.Key && c.NotBefore == leaf.NotBefore && c.NotAfter == leaf.NotAfter
}
func validInventory(r report) bool {
	if !reflect.DeepEqual(r.Client, client{}) || !slices.Equal(r.Excluded, []string{"actual-use"}) || len(r.Observations) > 500 {
		return false
	}
	seen := map[string]bool{}
	for _, o := range r.Observations {
		kind, index, ok := strings.Cut(o.Control, "-")
		n, err := strconv.Atoi(index)
		if !ok || err != nil || strconv.Itoa(n) != index || n < 1 || n > 500 || seen[o.Control] || o.Reason != "" {
			return false
		}
		seen[o.Control] = true
		switch kind {
		case "ssh", "vpn":
			if o.Source != "configuration" || !slices.Contains([]string{"agreement", "signature", "symmetric", "hash"}, o.Use) || o.Value != "unknown" && !isKnown(o.Use, o.Value) {
				return false
			}
		case "library":
			if o.Source != "component" || o.Use != "dependency" || o.Value != "unknown" && (!dependencyValue.MatchString(o.Value) || len(o.Value)-strings.LastIndexByte(o.Value, ' ')-1 > 18) {
				return false
			}
		default:
			return false
		}
	}
	return true
}
func validHandshake(c client) bool {
	h := c.Handshake
	if h == nil || !slices.Contains([]string{"TLS 1.2", "TLS 1.3"}, c.Protocol) || !slices.Contains([]string{"", "h2", "http/1.1"}, h.ALPN) || !slices.Contains([]string{"IPv4", "IPv6"}, h.Family) || h.Presented < 1 {
		return false
	}
	for _, n := range []int64{int64(h.Presented), int64(h.TLSSCTs), h.DNSms, h.TCPms, h.TLSms} {
		if n < 0 || n > 200000 {
			return false
		}
	}
	for _, suite := range append(tls.CipherSuites(), tls.InsecureCipherSuites()...) {
		if suite.Name == h.Cipher {
			v := uint16(tls.VersionTLS12)
			if c.Protocol == "TLS 1.3" {
				v = tls.VersionTLS13
			}
			return slices.Contains(suite.SupportedVersions, v)
		}
	}
	return false
}
func validEvidence(r report) bool {
	if r.Scope == "demo" {
		return reflect.DeepEqual(r, demo())
	}
	at, ok := timestamp(r.MeasuredAt)
	if !ok || r.MeasuredAt != r.AssessedAt {
		return false
	}
	rows := map[string]observation{}
	for _, o := range r.Observations {
		if o.Asset != "A" || o.ObservedAt != r.MeasuredAt {
			return false
		}
		if _, duplicate := rows[o.Control]; duplicate {
			return false
		}
		rows[o.Control] = o
	}
	matches := func(id, source, use, value, reason string) bool {
		return rows[id] == (observation{"A", id, source, use, value, r.MeasuredAt, reason})
	}
	c := r.Client
	switch r.Scope {
	case "inventory":
		return validInventory(r)
	case "file":
		return c.Advanced == nil && len(c.Chain) == 1 && validChain(c, at, false) && !c.Group && c.Handshake == nil && c.Protocol == "" && c.Error == "" && c.Validation == "" &&
			slices.Equal(r.Excluded, []string{"trust", "connection"}) && len(rows) == 2 && matches("cert-key", "certificate", "key", c.Key, "") && matches("cert-signature", "certificate", "signature", c.Signature, "")
	case "tls":
		if len(r.Excluded) != 0 || !c.Group {
			return false
		}
		if c.Validation != "valid" {
			problem := map[string]string{"invalid": "invalid", "authority": "invalid", "hostname": "invalid", "validity": "invalid", "timeout": "timeout", "connect": "failed"}[c.Error]
			expected := "unknown"
			if problem == "invalid" {
				expected = "invalid"
			}
			return problem != "" && reflect.DeepEqual(c, client{Group: true, Validation: expected, Error: c.Error}) && len(rows) == 2 && matches("tls-group", "unknown", "agreement", "", problem) && matches("tls-signature", "unknown", "signature", "", problem)
		}
		if c.Error != "" || !validChain(c, at, true) || !validHandshake(c) {
			return false
		}
		group := rows["tls-group"].Value
		if group != "" && !isKnown("agreement", group) || strings.Contains(group, "MLKEM") && c.Protocol != "TLS 1.3" {
			return false
		}
		if c.Advanced != nil && !validAdvanced(c, group) {
			return false
		}
		expected := collectedTLS(c, group, r.MeasuredAt)
		return reflect.DeepEqual(expected.Observations, r.Observations)
	default:
		return false
	}
}

// No free-form host, certificate, error or protocol fields in an exported run.
func validAdvanced(c client, group string) bool {
	a, h := c.Advanced, c.Handshake
	if len(a.Profiles) != 1+len(profiles) || !slices.Contains([]string{"exact", "wildcard", "other"}, a.NameMatch) ||
		!slices.Contains([]string{"absent", "good", "revoked", "unknown", "invalid", "stale"}, a.OCSP) ||
		(a.OCSP != "absent") != h.OCSPStapled || a.NameMatch == "wildcard" && c.Chain[0].Wildcards == 0 ||
		a.NameMatch == "exact" && c.Chain[0].DNSNames <= c.Chain[0].Wildcards {
		return false
	}
	first := a.Profiles[0]
	if first.ID != "default" || first.Status != "ok" || first.Certificate != "same" || first.Protocol != c.Protocol || first.Cipher != h.Cipher || first.Group != group || first.ALPN != h.ALPN || first.Retry != h.HelloRetry {
		return false
	}
	if a.CertificateBytes < 1 || a.CertificateBytes > first.Received || a.Extra < 0 || a.Extra > 200000 || a.Missing < 0 || a.Missing > max(0, len(c.Chain)-2) {
		return false
	}
	n := max(1, len(c.Chain)-1) - a.Missing + a.Extra
	if a.AnchorSent {
		if len(c.Chain) == 1 {
			return false
		}
		n++
	}
	if n != h.Presented {
		return false
	}
	for i, p := range a.Profiles {
		if i > 0 && p.ID != profiles[i-1].name || p.Millis < 0 || p.Millis > 200000 || p.Sent < 0 || p.Received < 0 || p.Sent > 1<<24 || p.Received > 1<<24 {
			return false
		}
		if p.Status != "ok" {
			if !slices.Contains([]string{"alert", "certificate", "timeout", "failed", "skipped"}, p.Status) ||
				p.Certificate != "" || p.Protocol != "" || p.Group != "" || p.Cipher != "" || p.Retry || p.ALPN != "" ||
				p.Status == "skipped" && (p.Millis > 0 || p.Sent > 0 || p.Received > 0) {
				return false
			}
			continue
		}
		if p.Sent == 0 || p.Received == 0 || p.Certificate != "same" && p.Certificate != "different" ||
			!validHandshake(client{Protocol: p.Protocol, Handshake: &handshake{Cipher: p.Cipher, ALPN: p.ALPN, Family: h.Family, Presented: 1}}) {
			return false
		}
		if i > 0 {
			spec := profiles[i-1]
			if p.Protocol != tls.VersionName(spec.version) || !slices.ContainsFunc(spec.groups, func(id tls.CurveID) bool { return groupName(id) == p.Group }) {
				return false
			}
		}
	}
	return true
}
