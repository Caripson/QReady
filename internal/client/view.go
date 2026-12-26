package client

import (
	"fmt"
	"strings"
)

type resultRow struct {
	Label, Value, Meaning string
	Confirmed             bool
}
type certificateRow struct{ Role, Key, Issuer, Period, SAN, Usage string }

func displayStatus(a assessment, l language) string {
	t := l.t
	if a.Use == "signature" && a.Status == "migrate" {
		return t("Klassisk signatur", "Traditional signature")
	}
	if a.Use == "agreement" && a.Status == "migrate" {
		return t("Klassiskt nyckelutbyte", "Traditional exchange")
	}
	if a.Use == "agreement" && a.Status == "verified" {
		return t("Postkvantstöd", "Post-quantum support")
	}
	return map[string]string{"unknown": t("Ej verifierat", "Unverified"), "verified": t("Verifierat stöd", "Verified support"), "migrate": t("Planera övergång", "Plan transition"), "partial": t("Observerat", "Observed"), "na": t("Ej tillämpligt", "Not applicable")}[a.Status]
}
func (v *view) addTechnical(r report, l language) {
	t := l.t
	yes := func(b bool) string {
		if b {
			return t("Ja", "Yes")
		}
		return t("Nej", "No")
	}
	c := r.Client
	v.Measured = t("Mättid", "Measured") + " · " + r.MeasuredAt
	if r.Scope == "tls" {
		v.Title = t("Teknisk TLS-rapport", "Technical TLS report")
	}
	if r.Scope == "file" {
		v.Title = t("Certifikatanalys", "Certificate analysis")
		v.Context = t("En vald fil. Tillit, spärrstatus och nyckelutbyte har inte kontrollerats.", "One selected file. Trust, revocation and key agreement have not been checked.")
	}
	if c.Error != "" {
		v.Context = t("Kontrollen avbröts. Uppgifterna är ej verifierade.", "Check stopped. The connection is unverified.") + " · " + c.Error
	}
	if h := c.Handshake; h != nil {
		ok := t("Verifierad", "Verified")
		v.Rows = append(v.Rows, resultRow{t("TLS-version", "TLS version"), c.Protocol, ok, true})
		if h.ALPN != "" {
			protocol := map[string]string{"h2": "HTTP/2", "http/1.1": "HTTP/1.1"}[h.ALPN]
			v.Rows = append(v.Rows, resultRow{t("HTTP-version", "HTTP version"), protocol, "ALPN · " + h.ALPN, false})
		}
		for _, a := range r.Assessments {
			if a.Control == "tls-group" {
				v.Rows = append(v.Rows, resultRow{t("Nyckelutbyte", "Key agreement"), a.Value, displayStatus(a, l), a.Status == "verified"})
			}
			if a.Control == "tls-signature" && len(c.Chain) > 0 {
				v.Rows = append(v.Rows, resultRow{t("Certifikatsignatur", "Certificate signature"), c.Chain[0].Signature, displayStatus(a, l), a.Status == "verified"})
			}
		}
		v.Rows = append(v.Rows, resultRow{t("Kryptosvit", "Cipher suite"), h.Cipher, h.Family + " · TCP 443", false})
		v.Details = []string{
			fmt.Sprintf("DNS %d ms · TCP %d ms · TLS %d ms · %s %d ms", h.DNSms, h.TCPms, h.TLSms, t("Totalt", "Total"), h.DNSms+h.TCPms+h.TLSms),
			fmt.Sprintf("HelloRetryRequest %s · %s %s · OCSP stapling %s · SCT %d", yes(h.HelloRetry), t("Återupptagen", "Resumed"), yes(h.Resumed), yes(h.OCSPStapled), h.TLSSCTs),
			fmt.Sprintf("%s %d · %s %d", t("Skickade certifikat", "Sent certificates"), h.Presented, t("Verifierad kedja", "Verified chain"), len(c.Chain)),
			t("Resultatet gäller en anslutning. Spärrstatus och andra klienter har inte testats.", "This result covers one connection. Revocation status and other clients remain untested."),
		}
	}
	for i, member := range c.Chain {
		name := t("Valt certifikat", "Selected certificate")
		if c.Handshake != nil {
			switch {
			case i == 0:
				name = t("Servercertifikat", "Server certificate")
			case i == len(c.Chain)-1:
				name = t("Betrodd rot", "Trust anchor")
			default:
				name = t("Mellancertifikat", "Intermediate CA")
			}
		}
		v.Certificates = append(v.Certificates, certificateRow{name, member.Key + " " + member.Parameter, member.Signature, member.NotBefore + " - " + member.NotAfter, fmt.Sprintf("SAN · %d DNS · %d %s · %d IP", member.DNSNames, member.Wildcards, t("jokertecken", "wildcards"), member.IPNames), strings.Join(member.Usage, ", ")})
	}
}
