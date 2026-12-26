//go:build !web

package qready

import (
	"io/fs"
	"os"
)

func Website() (fs.FS, error) {
	if _, err := os.Stat("dist/QReady/index.html"); err != nil {
		return nil, err
	}
	return os.DirFS("dist/QReady"), nil
}
