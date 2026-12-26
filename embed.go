// Package qready provides the immutable evidence and rules shared by web and CLI.
package qready

import _ "embed"

//go:embed rules/assessment.json
var Rules []byte

//go:embed fixtures/demo.json
var Demo []byte

//go:embed package.json
var Package []byte

//go:embed fixtures/session.json
var Session []byte
