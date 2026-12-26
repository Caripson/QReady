package client

import (
	"compress/gzip"
	"io"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestViewerEncodings(t *testing.T) {
	data := strings.Repeat("connect-src 'self';", 138)
	fs := fstest.MapFS{
		"en/index.html":     &fstest.MapFile{Data: []byte(data)},
		"assets/worker.mjs": &fstest.MapFile{Data: []byte(data)},
	}
	for _, file := range []string{"en/index.html", "assets/worker.mjs"} {
		for _, enc := range []string{"identity", "gzip, deflate, br", "gzip;q=0"} {
			req := httptest.NewRequest("GET", "http://127.0.0.1:4173/QReady/"+file, nil)
			req.Header.Set("Accept-Encoding", enc)
			rr := httptest.NewRecorder()
			if !staticText(rr, req, fs, file) || rr.Code != 200 {
				t.Fatal("empty viewer")
			}
			var reader io.Reader = rr.Body
			if enc == "gzip, deflate, br" {
				zr, err := gzip.NewReader(rr.Body)
				if err != nil {
					t.Fatal(err)
				}
				defer zr.Close()
				reader = zr
			} else if rr.Header().Get("Content-Encoding") != "" {
				t.Fatal("unexpected encoding")
			}
			got, err := io.ReadAll(reader)
			if err != nil {
				t.Fatal(err)
			}
			want := data
			if file == "en/index.html" {
				want = strings.Replace(data, "connect-src 'self'", "connect-src 'self' https://127.0.0.1:*", 1)
			} else if !strings.HasPrefix(rr.Header().Get("Content-Type"), "text/javascript") {
				t.Fatal("MIME")
			}
			if string(got) != want {
				t.Fatal("body changed")
			}
		}
	}
}
func TestIrrelevantFlags(t *testing.T) {
	for _, args := range [][]string{{"serve", "--file", "anything"}, {"doctor", "--host", "example.org"}, {"demo", "--authorized"}, {"inventory", "--port", "4096"}, {"preview", "--file", "test.pem", "--cbom"}} {
		if Run(args) != 2 {
			t.Fatal("unexpected option", args)
		}
	}
}
