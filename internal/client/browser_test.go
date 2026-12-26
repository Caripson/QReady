package client

import (
	"crypto/tls"
	"net"
	"slices"
	"testing"
	"time"
)

func TestBrowserOffer(t *testing.T) {
	for _, g := range []tls.CurveID{tls.X25519MLKEM768, tls.X25519} {
		ln, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: net.IPv4(127, 0, 0, 1)})
		if err != nil {
			t.Fatal(err)
		}
		ch := make(chan browserHello)
		go func() { ch <- observeBrowser(ln, time.Now().Add(2*time.Second)) }()
		conn, err := tls.Dial("tcp", ln.Addr().String(), &tls.Config{ServerName: "localhost", CurvePreferences: []tls.CurveID{g}})
		if err == nil {
			conn.Close()
			t.Fatal("hello observation must not complete TLS")
		}
		got := <-ch
		if !got.Available || !got.TLS13 || !slices.Contains(got.Groups, g.String()) {
			t.Fatal(got)
		}
		if g == tls.X25519 && slices.Contains(got.Groups, tls.X25519MLKEM768.String()) {
			t.Fatal("incorrect hybrid offer")
		}
	}
}
