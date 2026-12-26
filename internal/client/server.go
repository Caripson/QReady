package client

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	q "github.com/Caripson/QReady"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/netip"
	"os"
	"os/signal"
	"path"
	"strings"
	"sync/atomic"
	"time"
)

var exclusions = func() []netip.Prefix {
	var prefixes []netip.Prefix
	for _, s := range strings.Fields(`0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.0.0.0/24 192.0.2.0/24 192.88.99.0/24 192.168.0.0/16 198.18.0.0/15 198.51.100.0/24 203.0.113.0/24 224.0.0.0/4 240.0.0.0/4 2001::/23 2001:db8::/32 2002::/16 3fff::/20`) {
		prefixes = append(prefixes, netip.MustParsePrefix(s))
	}
	return prefixes
}()

func publicAddress(ip netip.Addr) bool {
	if ip.Zone() != "" || !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.Is4In6() {
		return false
	}
	if ip.Is6() && !netip.MustParsePrefix("2000::/3").Contains(ip) {
		return false
	}
	for _, prefix := range exclusions {
		if prefix.Contains(ip) {
			return false
		}
	}
	return true
}
func blockedAnswers(ips []netip.Addr) bool {
	if len(ips) < 1 || len(ips) > 32 {
		return true
	}
	for _, ip := range ips {
		if !publicAddress(ip) {
			return true
		}
	}
	return false
}
func blockedHost(host string) bool {
	if !validHost(host) {
		return true
	}
	for _, suffix := range []string{".local", ".localhost", ".internal", ".localdomain", ".lan", ".home", ".arpa", ".invalid", ".test", ".example", ".onion", ".alt", ".corp", ".private"} {
		if strings.HasSuffix(strings.ToLower(host), suffix) {
			return true
		}
	}
	return false
}
func measure(ctx context.Context, host string) (report, string) {
	if blockedHost(host) {
		return report{}, "blocked"
	}
	start := time.Now()
	// Use the absolute name, check every address and dial just one frozen IP.
	// SNI and certificate verification still use the original DNS name.
	ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", host+".")
	if err != nil {
		return report{}, "dns"
	}
	if blockedAnswers(ips) {
		return report{}, "blocked"
	}
	ip := ips[0]
	for _, candidate := range ips {
		if candidate.Is4() {
			ip = candidate
			break
		}
	}
	dns := time.Since(start)
	r := connect(ctx, net.JoinHostPort(ip.String(), "443"), &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12, NextProtos: []string{"h2", "http/1.1"}})
	if r.Client.Handshake != nil {
		r.Client.Handshake.DNSms = dns.Milliseconds()
	}
	return r, ""
}

type checkRequest struct {
	Host       string `json:"host"`
	Authorized bool   `json:"authorized"`
}

func inputCheck(body io.Reader) (string, bool) {
	var req checkRequest
	d := json.NewDecoder(body)
	d.DisallowUnknownFields()
	if d.Decode(&req) != nil || d.Decode(&struct{}{}) != io.EOF || !req.Authorized || blockedHost(req.Host) {
		return "", false
	}
	return strings.ToLower(req.Host), true
}
func api(addr string, check func(context.Context, string) (report, string)) http.Handler {
	var next atomic.Int64
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != "POST" || r.Host != addr || r.URL.RawQuery != "" || r.Header.Get("Origin") != "http://"+addr || r.Header.Get("Content-Type") != "application/json" {
			w.WriteHeader(403)
			return
		}
		host, ok := inputCheck(http.MaxBytesReader(w, r.Body, 1024))
		if !ok {
			w.WriteHeader(400)
			return
		}
		last := next.Load()
		if time.Now().Unix() < last || !next.CompareAndSwap(last, time.Now().Unix()+10) {
			w.WriteHeader(429)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
		defer cancel()
		result, issue := check(ctx, host)
		if issue != "" {
			w.WriteHeader(422)
			json.NewEncoder(w).Encode(map[string]string{"issue": issue})
			return
		}
		json.NewEncoder(w).Encode(result)
	})
}

// Compress only bundled, non-personal UI assets. API responses and reports
// never enter this path. Set script MIME types independently of OS defaults.
func staticText(w http.ResponseWriter, r *http.Request, site fs.FS, file string) bool {
	mime := map[string]string{".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".json": "application/json"}[path.Ext(file)]
	if mime == "" {
		return false
	}
	data, err := fs.ReadFile(site, file)
	if err != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		return true
	}
	if file == "sv/index.html" || file == "en/index.html" {
		// Only loopback pages offer the optional ClientHello test.
		data = bytes.Replace(data, []byte("connect-src 'self'"), []byte("connect-src 'self' https://127.0.0.1:*"), 1)
	}
	w.Header().Set("Content-Type", mime)
	w.Header().Set("Vary", "Accept-Encoding")
	if len(data) > 1024 && r.Header.Get("Range") == "" {
		for _, encoding := range strings.Split(r.Header.Get("Accept-Encoding"), ",") {
			if strings.TrimSpace(encoding) != "gzip" {
				continue
			}
			var buf bytes.Buffer
			z, _ := gzip.NewWriterLevel(&buf, gzip.BestSpeed)
			if _, err := z.Write(data); err == nil && z.Close() == nil && buf.Len() < len(data) {
				data = buf.Bytes()
				w.Header().Set("Content-Encoding", "gzip")
			}
			break
		}
	}
	http.ServeContent(w, r, path.Base(file), time.Time{}, bytes.NewReader(data))
	return true
}
func serve(l language, port int) int {
	if port < 1024 || port > 65535 {
		return 2
	}
	site, err := q.Website()
	if err != nil {
		fmt.Println(l.t("Bygg webbplatsen först.", "Build the site first."))
		return 3
	}
	addr := fmt.Sprintf("127.0.0.1:%d", port)
	handler := api(addr, measure)
	browser := browserAPI(addr)
	dkim := dkimAPI(addr, net.DefaultResolver.LookupTXT)
	static := http.StripPrefix("/QReady/", http.FileServerFS(site))
	router := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		if r.Host != addr {
			w.WriteHeader(403)
			return
		}
		if r.URL.Path == "/QReady/api/dkim" {
			dkim.ServeHTTP(w, r)
			return
		}
		if r.URL.Path == "/QReady/api/browser" {
			browser.ServeHTTP(w, r)
			return
		}
		if r.URL.Path == "/QReady/api/check" {
			handler.ServeHTTP(w, r)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			w.WriteHeader(405)
			return
		}
		if r.URL.Path == "/" || r.URL.Path == "/QReady" {
			http.Redirect(w, r, "/QReady/"+string(l)+"/", http.StatusTemporaryRedirect)
			return
		}
		file := strings.TrimPrefix(r.URL.Path, "/QReady/")
		if strings.HasSuffix(r.URL.Path, "/") {
			file += "index.html"
		}
		if !strings.HasPrefix(r.URL.Path, "/QReady/") || !fs.ValidPath(file) || path.Ext(file) == "" || strings.Contains(file, "\\") {
			w.WriteHeader(404)
			return
		}
		if st, err := fs.Stat(site, file); err != nil || !st.Mode().IsRegular() {
			b, _ := fs.ReadFile(site, "404.html")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.WriteHeader(404)
			w.Write(b)
			return
		}
		if staticText(w, r, site, file) {
			return
		}
		static.ServeHTTP(w, r)
	})
	listener, err := net.Listen("tcp4", addr)
	if err != nil {
		fmt.Println(l.t("Porten är upptagen. Välj --port.", "Port in use. Choose --port."))
		return 3
	}
	server := http.Server{Handler: router, ReadHeaderTimeout: 4 * time.Second, ReadTimeout: 6 * time.Second, WriteTimeout: 12 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 8192}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	go func() { <-ctx.Done(); server.Close() }()
	fmt.Println("QReady http://" + addr + "/QReady/" + string(l) + "/ · Ctrl+C")
	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
		return 3
	}
	return 0
}
