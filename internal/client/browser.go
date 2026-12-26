package client

import (
	"context"
	"crypto/rand"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"slices"
	"sync"
	"time"
)

// Inspect only the advertised key agreement groups in the browser's own
// loopback ClientHello. The server stops before sending any certificate.
// No certificate exception, installed root, user agent or browser log required.
type browserHello struct {
	Available bool     `json:"available"`
	TLS13     bool     `json:"tls13"`
	Groups    []string `json:"groups"`
}

func observeBrowser(ln *net.TCPListener, until time.Time) browserHello {
	defer ln.Close()
	var result browserHello
	if ln.SetDeadline(until) != nil {
		return result
	}
	raw, err := ln.AcceptTCP()
	if err != nil {
		return result
	}
	defer raw.Close()
	if !raw.RemoteAddr().(*net.TCPAddr).IP.IsLoopback() {
		return result
	}
	if raw.SetDeadline(until) != nil {
		return result
	}
	session := tls.Server(raw, &tls.Config{
		MinVersion: tls.VersionTLS12,
		GetConfigForClient: func(hello *tls.ClientHelloInfo) (*tls.Config, error) {
			result.Available = true
			result.TLS13 = slices.Contains(hello.SupportedVersions, tls.VersionTLS13)
			result.Groups = []string{}
			for _, g := range []tls.CurveID{tls.X25519MLKEM768, tls.SecP256r1MLKEM768, tls.SecP384r1MLKEM1024, tls.X25519, tls.CurveP256, tls.CurveP384, tls.CurveP521} {
				if !slices.Contains(hello.SupportedCurves, g) {
					continue
				}
				name := g.String()
				if g == tls.CurveP256 {
					name = "P-256"
				} else if g == tls.CurveP384 {
					name = "P-384"
				} else if g == tls.CurveP521 {
					name = "P-521"
				}
				result.Groups = append(result.Groups, name)
			}
			return nil, errors.New("hello recorded")
		},
	})
	ctx, cancel := context.WithDeadline(context.Background(), until)
	defer cancel()
	_ = session.HandshakeContext(ctx)
	return result
}

func browserAPI(addr string) http.Handler {
	var lock sync.Mutex
	var next, expires time.Time
	var key string
	var result chan browserHello
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != "POST" || r.Host != addr || r.URL.RawQuery != "" || r.Header.Get("Origin") != "http://"+addr || r.Header.Get("Content-Type") != "application/json" {
			w.WriteHeader(403)
			return
		}
		var req struct {
			Start bool   `json:"start"`
			Key   string `json:"key"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 180))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil || d.Decode(&struct{}{}) != io.EOF || req.Start == (req.Key != "") {
			w.WriteHeader(400)
			return
		}
		now := time.Now()
		lock.Lock()
		if req.Start {
			defer lock.Unlock()
			if now.Before(next) {
				w.WriteHeader(429)
				return
			}
			ln, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: net.IPv4(127, 0, 0, 1)})
			if err != nil {
				w.WriteHeader(503)
				return
			}
			next = now.Add(6 * time.Second)
			expires = now.Add(8 * time.Second)
			key = rand.Text()
			result = make(chan browserHello, 1)
			go func(ch chan browserHello) { ch <- observeBrowser(ln, now.Add(5*time.Second)); close(ch) }(result)
			go func(k string, expiry time.Time) {
				timer := time.NewTimer(time.Until(expiry))
				defer timer.Stop()
				<-timer.C
				lock.Lock()
				defer lock.Unlock()
				if k == key {
					key = ""
					result = nil
				}
			}(key, expires)
			fmt.Fprintf(w, `{"port":%d,"key":%q}`, ln.Addr().(*net.TCPAddr).Port, key)
			return
		}
		if req.Key != key || result == nil || now.After(expires) {
			lock.Unlock()
			w.WriteHeader(410)
			return
		}
		ch := result
		key = ""
		result = nil
		lock.Unlock()
		select {
		case hello := <-ch:
			_ = json.NewEncoder(w).Encode(hello)
		case <-r.Context().Done():
			return
		}
	})
}
