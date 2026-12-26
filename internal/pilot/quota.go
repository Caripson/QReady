// Package pilot implements the optional, separately hosted online service.
package pilot

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"slices"
	"strconv"
	"time"
)

const (
	weeklyMax        = 5
	weeklyWindow     = 7 * 24 * time.Hour
	dailyMax         = 100
	monthlyMax       = 2000
	domainMax        = 10
	requestsPerDay   = 1000
	requestsPerMonth = 15000
)

var (
	errConflict = errors.New("state changed")
	errPaused   = errors.New("paused")
)

// Store must provide strongly consistent snapshots and atomic compare-and-swap.
// Missing, stale, malformed or unavailable production state fails closed.
type Store interface {
	Load(context.Context) (Ledger, string, error)
	Replace(context.Context, Ledger, string) error
}

var Conflict = errConflict

type Ledger struct {
	Version       int     `json:"version"`
	Day           string  `json:"day"`
	Month         string  `json:"month"`
	DayCount      int     `json:"dayCount"`
	DayRequests   int     `json:"dayRequests"`
	MonthRequests int     `json:"monthRequests"`
	MonthCount    int     `json:"monthCount"`
	Last          int64   `json:"last"`
	Stopped       bool    `json:"stopped"`
	Entries       []entry `json:"entries"`
}
type entry struct {
	At     int64  `json:"at"`
	ID     string `json:"id"`
	Domain string `json:"domain"`
	Nonce  string `json:"nonce"`
}
type Result struct {
	Issue     string `json:"issue,omitempty"`
	Remaining int    `json:"remaining"`
	Reset     int64  `json:"reset,omitempty"`
}
type Quota struct {
	store Store
	key   []byte
}

func tag(key []byte, purpose, value string) string {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(purpose + "\x00" + value))
	return base64.RawURLEncoding.EncodeToString(h.Sum(nil))
}

// Always use the immutable numeric ID returned by GitHub /user, never a name,
// e-mail, browser-supplied ID or the current OAuth token.
func (q Quota) account(id int64) string {
	if id < 1 {
		return ""
	}
	return tag(q.key, "account", strconv.FormatInt(id, 10))
}
func (q Quota) calculate(l *Ledger, account, domain, nonce string, now time.Time) Result {
	t := now.UTC()
	if l.Stopped || l.Version != 1 || l.Last > t.Unix() || len(l.Entries) > dailyMax*8 || l.MonthCount < 0 || l.DayCount < 0 || l.MonthRequests < 0 || l.DayRequests < 0 {
		return Result{Issue: "paused"}
	}
	if d := t.Format(time.DateOnly); l.Day != d {
		l.Day = d
		l.DayCount = 0
		l.DayRequests = 0
	}
	if m := t.Format("2006-01"); l.Month != m {
		l.Month = m
		l.MonthCount = 0
		l.MonthRequests = 0
	}
	keep := l.Entries[:0]
	var reset int64
	used, byDomain := 0, 0
	for _, e := range l.Entries {
		if e.At > t.Unix() || e.ID == "" || e.Nonce == "" {
			return Result{Issue: "paused"}
		}
		if e.At <= t.Add(-weeklyWindow).Unix() {
			continue
		}
		if nonce != "" && e.Nonce == nonce {
			return Result{Issue: "expired"}
		}
		if e.ID == account {
			used++
			if reset == 0 || reset > e.At {
				reset = e.At
			}
		}
		if e.At <= t.Add(-24*time.Hour).Unix() {
			e.Domain = ""
		} else if domain != "" && e.Domain == domain {
			byDomain++
		}
		keep = append(keep, e)
	}
	l.Entries = keep
	if used >= weeklyMax {
		return Result{Issue: "weekly", Reset: reset + int64(weeklyWindow/time.Second)}
	}
	if l.MonthCount >= monthlyMax || l.DayCount >= dailyMax {
		return Result{Issue: "paused"}
	}
	if byDomain >= domainMax {
		return Result{Issue: "domain"}
	}
	if nonce == "" {
		return Result{Remaining: weeklyMax - used}
	}
	l.Entries = append(l.Entries, entry{At: t.Unix(), ID: account, Domain: domain, Nonce: nonce})
	l.Last = t.Unix()
	l.MonthCount++
	l.DayCount++
	return Result{Remaining: weeklyMax - used - 1}
}

// Admit counts all accepted Lambda requests, including unsuccessful logins
// and proofs. This independent global stop is applied before GitHub or DNS.
// Rejections can still cost a Lambda invocation and one S3 read.
func Admit(ctx context.Context, store Store, now time.Time) bool {
	if store == nil || ctx.Err() != nil {
		return false
	}
	l, rev, err := store.Load(ctx)
	if err != nil || rev == "" {
		return false
	}
	if (Quota{}).calculate(&l, "", "", "", now).Issue != "" || l.DayRequests >= requestsPerDay || l.MonthRequests >= requestsPerMonth {
		return false
	}
	l.DayRequests++
	l.MonthRequests++
	l.Last = now.UTC().Unix()
	// A conflicting writer is unusual with concurrency one. Do not retry
	// authentication or a cost reservation when the outcome is uncertain.
	return store.Replace(ctx, l, rev) == nil
}

// Reserve once after proof and before dialing. Never refund a network failure.
// Exactly seven 24-hour days elapse before a consumed slot becomes available.
func (q Quota) take(ctx context.Context, id, host, challenge string, t time.Time) Result {
	if id == "" {
		return Result{Issue: "login"}
	}
	if len(q.key) < 32 || q.store == nil || host == "" || challenge == "" {
		return Result{Issue: "paused"}
	}
	domain := tag(q.key, "domain", host)
	nonce := tag(q.key, "nonce", challenge)
	for range 8 {
		l, version, err := q.store.Load(ctx)
		if err != nil || version == "" {
			break
		}
		result := q.calculate(&l, id, domain, nonce, t)
		if result.Issue != "" {
			return result
		}
		err = q.store.Replace(ctx, l, version)
		if err == nil {
			return result
		}
		if !errors.Is(err, errConflict) || ctx.Err() != nil {
			break
		}
	}
	return Result{Issue: "paused"}
}
func (q Quota) available(ctx context.Context, id, host, challenge string, t time.Time) Result {
	if id == "" {
		return Result{Issue: "login"}
	}
	l, version, err := q.store.Load(ctx)
	if err != nil || version == "" {
		return Result{Issue: "paused"}
	}
	// Use a disposable snapshot. A consumed proof must be rejected before
	// even a repeat DNS lookup. The conditional write in take is authoritative.
	l.Entries = slices.Clone(l.Entries)
	nonce := ""
	if challenge != "" {
		nonce = tag(q.key, "nonce", challenge)
	}
	return q.calculate(&l, id, tag(q.key, "domain", host), nonce, t)
}
