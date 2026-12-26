package client

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	q "github.com/Caripson/QReady"
	"slices"
	"strings"
	"time"
)

type observation struct {
	Asset      string `json:"asset"`
	Control    string `json:"control"`
	Source     string `json:"source"`
	Use        string `json:"use"`
	Value      string `json:"value"`
	ObservedAt string `json:"observedAt"`
	Reason     string `json:"reason,omitempty"`
}
type assessment struct {
	observation
	Rule      string `json:"rule"`
	Reference string `json:"reference"`
	Status    string `json:"status"`
}
type client struct {
	Advanced   *extended     `json:"advanced,omitempty"`
	Handshake  *handshake    `json:"handshake,omitempty"`
	Chain      []certDetails `json:"chain,omitempty"`
	Error      string        `json:"error,omitempty"`
	Group      bool          `json:"group"`
	Protocol   string        `json:"protocol,omitempty"`
	Validation string        `json:"validation,omitempty"`
	Key        string        `json:"key,omitempty"`
	Signature  string        `json:"signature,omitempty"`
	NotBefore  string        `json:"notBefore,omitempty"`
	NotAfter   string        `json:"notAfter,omitempty"`
}
type report struct {
	SchemaVersion   string        `json:"schemaVersion"`
	ToolVersion     string        `json:"toolVersion"`
	RulesetVersion  string        `json:"rulesetVersion"`
	RulesetChecksum string        `json:"rulesetChecksum"`
	MeasuredAt      string        `json:"measuredAt"`
	AssessedAt      string        `json:"assessedAt"`
	Scope           string        `json:"scope"`
	Client          client        `json:"client"`
	Excluded        []string      `json:"excluded"`
	Observations    []observation `json:"observations"`
	Assessments     []assessment  `json:"assessments"`
}

var pkg struct{ Version string }
var rules struct {
	Version    string
	MaxAgeDays int
	Rules      []struct {
		ID, Use, Status, Reference string
		Sources, Values            []string
	}
}

func init() {
	if json.Unmarshal(q.Rules, &rules) != nil || json.Unmarshal(q.Package, &pkg) != nil || len(rules.Rules) == 0 {
		panic("embedded rules")
	}
}
func now() string                { return time.Now().UTC().Format(time.RFC3339) }
func (o observation) id() string { return o.Asset + "/" + o.Control + "/" + o.Use }
func (r report) reviewed() int {
	n := 0
	for _, a := range r.Assessments {
		if a.Status != "unknown" && a.Status != "na" {
			n++
		}
	}
	return n
}
func assess(o observation, at string) assessment {
	a := assessment{o, "EVID-01", "inventory", "unknown"}
	measured, e1 := time.Parse(time.RFC3339, o.ObservedAt)
	reviewed, e2 := time.Parse(time.RFC3339, at)
	switch {
	case o.Reason == "outside":
		a.Status = "na"
	case o.Reason != "":
	case o.Value == "":
		a.Reason = "missing"
	case e1 != nil || e2 != nil:
		a.Reason = "invalid"
	case measured.After(reviewed):
		a.Reason = "future"
	case reviewed.Sub(measured) > time.Duration(rules.MaxAgeDays)*24*time.Hour:
		a.Reason = "stale"
	case o.Source != "session" && o.Source != "certificate":
		a.Reason = "limited"
	default:
		for _, rule := range rules.Rules {
			if rule.Use == o.Use && slices.Contains(rule.Sources, o.Source) && slices.Contains(rule.Values, o.Value) {
				return assessment{o, rule.ID, rule.Reference, rule.Status}
			}
		}
		a.Reason = "unsupported"
	}
	return a
}
func build(obs []observation, at, scope string, c client, excluded ...string) report {
	hash := sha256.Sum256(q.Rules)
	slices.SortFunc(obs, func(a, b observation) int { return strings.Compare(a.id(), b.id()) })
	r := report{"1.0", pkg.Version, rules.Version, hex.EncodeToString(hash[:]), at, at, scope, c, append([]string{}, excluded...), obs, []assessment{}}
	for _, o := range obs {
		r.Assessments = append(r.Assessments, assess(o, at))
	}
	return r
}
func demo() report {
	var obs []observation
	if json.Unmarshal(q.Demo, &obs) != nil || len(obs) != 4 {
		panic("embedded example")
	}
	var c client
	if json.Unmarshal(q.Session, &c) != nil {
		panic("embedded session")
	}
	return build(obs, obs[0].ObservedAt, "demo", c)
}
