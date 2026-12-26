package client

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

// A selector must be explicitly supplied. No discovery, wildcard, MX or SMTP
// probes. The final dot prevents a local DNS search suffix from being added.
func dkimName(host, selector string) (string, bool) {
	if blockedHost(host) || len(selector) > 253 {
		return "", false
	}
	for _, part := range strings.Split(selector, ".") {
		if !labelPattern.MatchString(part) {
			return "", false
		}
	}
	name := strings.ToLower(selector + "._domainkey." + host)
	if len(name) > 253 {
		return "", false
	}
	return name + ".", true
}

type dkimRequest struct {
	Host       string   `json:"host"`
	Selectors  []string `json:"selectors"`
	Authorized bool     `json:"authorized"`
}

type dkimResponse struct {
	Records    []string `json:"records,omitempty"`
	Issue      string   `json:"issue,omitempty"`
	ObservedAt string   `json:"observedAt"`
}

type txtLookup func(context.Context, string) ([]string, error)

func queryDKIM(ctx context.Context, name string, lookup txtLookup) dkimResponse {
	rows, err := lookup(ctx, name)
	out := dkimResponse{ObservedAt: time.Now().UTC().Format(time.RFC3339)}
	var dns *net.DNSError
	switch {
	case err != nil && errors.As(err, &dns) && dns.IsNotFound:
		out.Issue = "missing"
	case err != nil:
		out.Issue = "dns"
	case len(rows) == 0:
		out.Issue = "missing"
	case len(rows) > 8:
		out.Issue = "ambiguous"
	default:
		total := 0
		for _, row := range rows {
			total += len(row)
			if len(row) > 8192 || total > 16384 {
				out.Issue = "size"
				return out
			}
		}
		// LookupTXT joins the fragments within an RR. Keep separate RRs separate.
		out.Records = rows
	}
	return out
}

func dkimAPI(addr string, lookup txtLookup) http.Handler {
	var next atomic.Int64
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != "POST" || r.Host != addr || r.URL.RawQuery != "" || r.URL.ForceQuery || r.Header.Get("Origin") != "http://"+addr || r.Header.Get("Content-Type") != "application/json" {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		var req dkimRequest
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil || d.Decode(&struct{}{}) != io.EOF || !req.Authorized {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if len(req.Selectors) < 1 || len(req.Selectors) > 3 {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		names := make([]string, 0, len(req.Selectors))
		seen := make(map[string]bool)
		for _, selector := range req.Selectors {
			name, ok := dkimName(req.Host, selector)
			if !ok || seen[name] {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			seen[name] = true
			names = append(names, name)
		}
		last := next.Load()
		now := time.Now().UnixNano()
		if now < last || !next.CompareAndSwap(last, now+int64(6*time.Second)) {
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		results := make([]dkimResponse, 0, len(names))
		for _, name := range names {
			results = append(results, queryDKIM(ctx, name, lookup))
		}
		_ = json.NewEncoder(w).Encode(results)
	})
}
