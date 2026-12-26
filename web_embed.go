//go:build web

package qready

import (
	"embed"
	"io/fs"
)

//go:embed dist/QReady
var site embed.FS

func Website() (fs.FS, error) { return fs.Sub(site, "dist/QReady") }
