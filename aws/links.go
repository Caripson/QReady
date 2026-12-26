package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"encoding/base64"
	"regexp"
	"strings"
	"time"

	"github.com/Caripson/QReady/internal/pilot"
	"github.com/aws/aws-sdk-go-v2/feature/cloudfront/sign"
)

var (
	distributionName = regexp.MustCompile(`^d[a-z0-9]{6,32}\.cloudfront\.net$`)
	keyName          = regexp.MustCompile(`^[A-Z0-9]{6,32}$`)
	checkLink        = regexp.MustCompile(`^/check/[a-f0-9]{64}(/[a-f0-9]{64})?$`)
)

// Load only the dedicated CloudFront key. It is not a GitHub App key,
// a GitHub user token or the anonymous ID key. The public half is pinned to
// the distribution's /check/* behaviour using a trusted key group.
func signedLinks(host, publicID, private string) (pilot.SignURL, error) {
	if !distributionName.MatchString(host) || !keyName.MatchString(publicID) {
		return nil, stopped
	}
	pem, err := base64.StdEncoding.Strict().DecodeString(private)
	if err != nil {
		return nil, stopped
	}
	signer, err := sign.LoadPEMPrivKeyPKCS8AsSigner(strings.NewReader(string(pem)))
	if err != nil {
		return nil, stopped
	}
	key, ok := signer.(*ecdsa.PrivateKey)
	if !ok || key.Curve != elliptic.P256() {
		return nil, stopped
	}
	sdk := sign.NewURLSigner(publicID, key)
	sdk.HashAlg = sign.HashSHA256
	return func(path string, expiry time.Time) (string, error) {
		if !checkLink.MatchString(path) {
			return "", stopped
		}
		return sdk.Sign("https://"+host+path, expiry.UTC())
	}, nil
}
