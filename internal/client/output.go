package client

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"html/template"
	"io"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"strings"
	"time"
)

var templateReport = template.Must(template.New("report").Parse(`<!doctype html><html lang="{{.Lang}}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>QReady · {{.Title}}</title>
<style>
body{max-width:860px;padding:3%;margin:auto;background:#fbfcf9;color:#122941;font:16px/1.55 system-ui;overflow-wrap:anywhere}
header{background:#102943;color:#fff;padding:1.75rem;border-radius:16px}
header b{color:#7aebd6}h1{line-height:1.25;margin:.6em 0}
h2,b{color:#006e66}article{padding:1em 0;break-inside:avoid;border-top:1px solid #cddbdc}h3{margin:0}p{margin:.65em 0}small{display:block;color:#365569}
header small{color:#dbf0ee}footer{margin-top:3em}.card{background:#edf6f5;padding:1em 1.3em;margin:1.2em 0;border-radius:14px}
.row{display:grid;grid-template-columns:30% 43% 27%;gap:0;align-items:center;padding:1em 0}
.row+.row{border-top:1px solid #d6e5e3}.row span{text-align:right;font-size:.925rem;color:#355078}
.row strong{padding-right:10px}.row .ok{color:#006e66;font-weight:bold}
@media(max-width:620px){.row{display:block}.row span,.row strong{display:block;text-align:left}}
@media print{body{font-size:11pt}header,header small{color:#122941}header b{color:#006e66}.card,header{break-inside:avoid}}
</style></head>
<body><header><b>QReady · {{.Version}}</b><h1>{{.Title}}</h1><p>{{.Summary}}</p>{{if .Context}}<p>{{.Context}}</p>{{end}}<small>{{.Measured}}</small></header>
{{if .Rows}}<section class="card">{{range .Rows}}<div class="row"><div>{{.Label}}</div><strong>{{.Value}}</strong><span {{if .Confirmed}}class="ok"{{end}}>{{.Meaning}}</span></div>{{end}}</section>{{end}}
{{range .Details}}<p>{{.}}</p>{{end}}
{{range .Certificates}}<article class="card"><h3>{{.Role}}</h3><p><b>{{.Key}} · {{.Issuer}}</b></p><p>{{.Period}}</p><small>{{.SAN}}</small><small>{{.Usage}}</small></article>{{end}}
<p>{{.Limitation}}</p>{{range .Findings}}<article><h3>{{.Name}} · {{.Status}}</h3><p>{{.Value}}</p><p>{{.Why}}</p><p>{{.Next}}</p><small>{{.Evidence}}</small></article>{{end}}
<h2>{{.Plan}}</h2>{{range .Actions}}<article>{{range .}}<p>{{.}}</p>{{end}}</article>{{end}}
<footer>{{.Credit}} · Apache-2.0<small>{{.Rules}}</small></footer></body></html>`))

type finding struct{ Name, Status, Value, Why, Next, Evidence string }
type view struct {
	Rows                                                                        []resultRow
	Certificates                                                                []certificateRow
	Details                                                                     []string
	Lang                                                                        language
	Title, Version, Summary, Context, Limitation, Measured, Plan, Credit, Rules string
	Findings                                                                    []finding
	Actions                                                                     [][]string
}

func describe(r report, l language) view {
	t := l.t
	v := view{Lang: l, Version: pkg.Version, Title: t("Lokal rapport", "Local report"), Summary: fmt.Sprintf("%d %s %d %s", r.reviewed(), t("av", "of"), len(r.Assessments), t("kontroller bedömda", "checks assessed")),
		Plan: t("Föreslagen handlingsplan", "Suggested action plan"), Credit: t("Skapat av Johan Caripson", "Created by Johan Caripson"),
		Limitation: t("Avser endast valt underlag vid mättillfället. Ingen certifiering.", "Limited to the chosen evidence at measurement time. No certification."),
		Rules:      r.AssessedAt + " · " + t("Regler", "Rules") + " " + r.RulesetVersion + " · SHA-256 " + r.RulesetChecksum}
	if r.Scope == "demo" {
		v.Title = t("Tjänst A · Fiktivt exempel", "Service A · Fictional example")
		v.Context = t("Avtalet ska skyddas i tio år. Vi vet hur en anslutning såg ut. Underlag för arkivet och den äldre integrationen saknas. Be leverantören om omfattning och ett testdatum.", "The contract needs ten years of protection. We observed one connection. Evidence for the archive and legacy integration is missing. Request scope and a test date from your supplier.")
	}
	v.addTechnical(r, l)
	controls := map[string]string{"archive": t("Arkiv", "Archive"), "legacy": t("Äldre integration", "Legacy integration"), "tls-group": t("Nyckelutbyte", "Key agreement"), "tls-signature": t("Certifikatsignatur", "Certificate signature"), "cert-signature": t("Utfärdarens signatur", "Issuer signature"), "cert-key": t("Publik nyckel", "Public key"), "session-cipher": t("Symmetrisk kryptering", "Symmetric encryption"), "session-hash": t("Hashfunktion", "Hash")}
	reasons := map[string]string{"missing": t("Underlag saknas.", "Evidence is missing."), "timeout": t("Tidsgräns nådd.", "Timed out."), "invalid": t("Valideringen misslyckades.", "Validation failed."), "failed": t("Anslutningen misslyckades.", "Connection failed."), "unmeasured": t("Mätstöd saknas.", "Group measurement unavailable."), "limited": t("Installerat eller konfigurerat. Användning har inte observerats.", "Installed or configured. Actual use was not observed."), "stale": t("Underlaget är för gammalt.", "Evidence is too old.")}
	for _, a := range r.Assessments {
		name := controls[a.Control]
		if name == "" {
			name = a.Control
		}
		why := reasons[a.Reason]
		next := t("Be ansvarig om ett aktuellt, avgränsat prov inom 30 dagar.", "Ask the owner for a current scoped test within 30 days.")
		switch a.Status {
		case "migrate":
			why = t("Klassisk metod. Planera byte för denna användning. Övriga egenskaper bedöms separat.", "Traditional method. Plan a transition for this use. Other properties need separate checks.")
			next = t("Be IT kontrollera versioner och planera ett pilotprov inom 30 dagar.", "Ask IT to check versions and plan a pilot within 30 days.")
		case "verified":
			why = t("Stöd observerat för denna kontroll. Andra anslutningar kan skilja sig.", "Support observed for this check only. Other connections may differ.")
			next = t("Systemägaren upprepar provet vid nästa byte.", "Service owner to repeat the check at the next change.")
		case "partial":
			why = t("Värdet beskriver bara en del. Nyckelhanteringen behöver utredas.", "This value covers only one part. Review key management separately.")
		}
		if why == "" {
			why = t("Ingen regel kan verifiera detta användningsområde med befintligt underlag.", "No rule can verify this use from the evidence available.")
		}
		if a.Status == "migrate" && a.Use == "signature" {
			why = t("Utfärdaren använde en klassisk signatur. Nyckelutbytet bedöms separat.", "The issuer used a traditional signature. Key agreement is assessed separately.")
			next = t("Fråga utfärdaren om framtida stöd vid nästa planerade förnyelse.", "Ask the issuer about future support at the next planned renewal.")
		}
		v.Findings = append(v.Findings, finding{name, displayStatus(a, l), a.Value, why, next, strings.Join([]string{a.Asset, a.Source, a.Use, a.ObservedAt, a.Rule, a.Reference}, " · ")})
	}
	date, _ := time.Parse(time.RFC3339, r.AssessedAt)
	action := func(day int, role, task, done string) {
		v.Actions = append(v.Actions, []string{fmt.Sprint(day) + " " + t("dagar", "days"), date.AddDate(0, 0, day).Format(time.DateOnly), role, task, done})
	}
	first := t("Dokumentera källa, skyddstid och öppna frågor.", "Record sources, protection period and gaps.")
	if r.Scope == "demo" {
		first = t("Bekräfta tio år och fråga leverantören om arkiv och äldre integration.", "Confirm ten years and ask the supplier about the archive and legacy integration.")
	}
	action(30, t("Informationsägare och inköp", "Information owner and procurement"), first, t("Varje fråga har en ägare och ett datum.", "Each question has an owner and date."))
	action(60, "IT", t("Jämför versioner och planera pilot och återgång.", "Compare versions and plan a pilot and rollback."), t("Testmiljö och krav är kända.", "Test environment and criteria are known."))
	action(90, t("Systemägare", "Service owner"), t("Mät på nytt och jämför.", "Repeat and compare."), t("Varje lucka har ett beslut och nästa datum.", "Every gap has a decision and follow-up date."))
	return v
}
func bom(r report) any {
	type obj = map[string]any
	parts := []obj{{"type": "application", "name": "Service A", "bom-ref": "service-A"}}
	deps := []string{}
	for _, o := range r.Observations {
		primitive := map[string]string{"agreement": "key-agree", "signature": "signature", "hash": "hash", "symmetric": "ae"}[o.Use]
		if primitive == "" || o.Value == "" || o.Value == "unknown" {
			continue
		}
		ref := fmt.Sprintf("algorithm-%d", len(parts))
		deps = append(deps, ref)
		parts = append(parts, obj{"type": "cryptographic-asset", "name": o.Value, "bom-ref": ref, "cryptoProperties": obj{"assetType": "algorithm", "algorithmProperties": obj{"primitive": primitive}}})
	}
	if len(deps) == 0 {
		return nil
	}
	return obj{"bomFormat": "CycloneDX", "specVersion": "1.6", "version": 1, "components": parts, "dependencies": []obj{{"ref": "service-A", "dependsOn": deps}}}
}
func writeResults(out string, r report, l language, withBom bool) error {
	v := describe(r, l)
	var html, actions bytes.Buffer
	if err := templateReport.Execute(&html, v); err != nil {
		return err
	}
	w := csv.NewWriter(&actions)
	w.UseCRLF = true
	if err := w.WriteAll(append([][]string{{l.t("Tid", "Time"), l.t("Datum", "Date"), l.t("Roll", "Role"), l.t("Uppgift", "Task"), l.t("Klart när", "Done when")}}, v.Actions...)); err != nil {
		return err
	}
	data, err := json.MarshalIndent(r, "", "  ")
	if err != nil {
		return err
	}
	files := map[string][]byte{"report.html": html.Bytes(), "actions.csv": actions.Bytes(), "report.json": data}
	if withBom {
		if b := bom(r); b != nil {
			buf, err := json.MarshalIndent(b, "", "  ")
			if err != nil {
				return err
			}
			files["report.cbom.json"] = buf
		} else {
			fmt.Println(l.t("Inga kända algoritmer för CBOM.", "No known algorithms for CBOM."))
		}
	}
	if err := os.Mkdir(out, 0700); err != nil {
		return err
	}
	root, err := os.OpenRoot(out)
	if err != nil {
		return err
	}
	defer root.Close()
	for name, content := range files {
		f, err := root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			return err
		}
		_, writeErr := f.Write(content)
		closeErr := f.Close()
		if writeErr != nil {
			return writeErr
		}
		if closeErr != nil {
			return closeErr
		}
	}
	return nil
}

var ordinary = regexp.MustCompile(`^[a-zA-Z0-9._+ /-]{0,64}$`)

// Re-open a local report only if recomputation exactly reproduces it.
func readReport(file string) (report, error) {
	s, err := os.Lstat(file)
	if err != nil || !s.Mode().IsRegular() || s.Size() > 5242880 || filepath.Ext(file) != ".json" {
		return report{}, errInput
	}
	f, err := os.Open(file)
	if err != nil {
		return report{}, errInput
	}
	defer f.Close()
	dec := json.NewDecoder(io.LimitReader(f, 5242881))
	dec.DisallowUnknownFields()
	var r report
	if dec.Decode(&r) != nil || dec.Decode(&struct{}{}) != io.EOF || len(r.Observations) < 1 || len(r.Observations) > 512 {
		return report{}, errInput
	}
	if _, err = time.Parse(time.RFC3339, r.AssessedAt); err != nil {
		return report{}, errInput
	}
	if r.Scope == "demo" && !reflect.DeepEqual(r, demo()) {
		return report{}, errInput
	}
	for _, o := range r.Observations {
		if o.Asset != "A" || !ordinary.MatchString(o.Value) || !ordinary.MatchString(o.Control) || !ordinary.MatchString(o.Use) || !ordinary.MatchString(o.Source) {
			return report{}, errInput
		}
	}
	candidate := build(r.Observations, r.AssessedAt, r.Scope, r.Client, r.Excluded...)
	if !reflect.DeepEqual(candidate, r) {
		return report{}, errInput
	}
	return candidate, nil
}
