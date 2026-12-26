package client

import (
	"crypto/ecdsa"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"net"
	"strconv"
	"strings"
	"time"
)

type certDetails struct {
	Key          string   `json:"key"`
	Parameter    string   `json:"parameter"`
	Signature    string   `json:"signature"`
	NotBefore    string   `json:"notBefore"`
	NotAfter     string   `json:"notAfter"`
	IsCA         bool     `json:"isCA"`
	Version      int      `json:"version"`
	DNSNames     int      `json:"dnsNames"`
	Wildcards    int      `json:"wildcards"`
	IPNames      int      `json:"ipNames"`
	Usage        []string `json:"usage"`
	OCSP         bool     `json:"ocsp"`
	CRL          bool     `json:"crl"`
	EmbeddedSCTs bool     `json:"embeddedScts"`
}
type handshake struct {
	Cipher      string `json:"cipher"`
	ALPN        string `json:"alpn"`
	Family      string `json:"family"`
	Presented   int    `json:"presented"`
	OCSPStapled bool   `json:"ocspStapled"`
	TLSSCTs     int    `json:"tlsScts"`
	HelloRetry  bool   `json:"helloRetry"`
	Resumed     bool   `json:"resumed"`
	DNSms       int64  `json:"dnsMs"`
	TCPms       int64  `json:"tcpMs"`
	TLSms       int64  `json:"tlsMs"`
}

func describeCert(cert *x509.Certificate) certDetails {
	d := certDetails{Key: cert.PublicKeyAlgorithm.String(), Parameter: "", Signature: cert.SignatureAlgorithm.String(), Usage: []string{},
		NotBefore: cert.NotBefore.UTC().Format("2006-01-02T15:04:05.000Z"), NotAfter: cert.NotAfter.UTC().Format("2006-01-02T15:04:05.000Z"),
		IsCA: cert.IsCA, Version: cert.Version, DNSNames: len(cert.DNSNames), IPNames: len(cert.IPAddresses), OCSP: len(cert.OCSPServer) > 0, CRL: len(cert.CRLDistributionPoints) > 0}
	switch k := cert.PublicKey.(type) {
	case *rsa.PublicKey:
		d.Parameter = strconv.Itoa(k.N.BitLen())
	case *ecdsa.PublicKey:
		d.Key = "EC"
		d.Parameter = k.Curve.Params().Name
	}
	for _, s := range cert.DNSNames {
		if strings.HasPrefix(s, "*.") {
			d.Wildcards++
		}
	}
	for _, ext := range cert.Extensions {
		if ext.Id.String() == "1.3.6.1.4.1.11129.2.4.2" {
			d.EmbeddedSCTs = true
		}
	}
	for i, usage := range []string{"digitalSignature", "contentCommitment", "keyEncipherment", "dataEncipherment", "keyAgreement", "certSign", "crlSign", "encipherOnly", "decipherOnly"} {
		if cert.KeyUsage&(1<<i) != 0 {
			d.Usage = append(d.Usage, usage)
		}
	}
	for _, u := range cert.ExtKeyUsage {
		if s := map[x509.ExtKeyUsage]string{x509.ExtKeyUsageServerAuth: "serverAuth", x509.ExtKeyUsageClientAuth: "clientAuth", x509.ExtKeyUsageCodeSigning: "codeSigning", x509.ExtKeyUsageOCSPSigning: "ocspSigning", x509.ExtKeyUsageAny: "anyUsage"}[u]; s != "" {
			d.Usage = append(d.Usage, s)
		}
	}
	return d
}
func sessionInfo(s tls.ConnectionState, addr net.Addr, tcp, tlsTime time.Duration) client {
	c := certInfo(s.PeerCertificates[0])
	c.Group = true
	c.Validation = "valid"
	c.Protocol = tls.VersionName(s.Version)
	family := "IPv6"
	if a, ok := addr.(*net.TCPAddr); ok && a.IP.To4() != nil {
		family = "IPv4"
	}
	c.Handshake = &handshake{Cipher: tls.CipherSuiteName(s.CipherSuite), ALPN: s.NegotiatedProtocol, Family: family, Presented: len(s.PeerCertificates), OCSPStapled: len(s.OCSPResponse) > 0, TLSSCTs: len(s.SignedCertificateTimestamps), HelloRetry: s.HelloRetryRequest, Resumed: s.DidResume, TCPms: tcp.Milliseconds(), TLSms: tlsTime.Milliseconds()}
	c.Chain = nil
	for _, cert := range s.VerifiedChains[0] {
		c.Chain = append(c.Chain, describeCert(cert))
	}
	return c
}
