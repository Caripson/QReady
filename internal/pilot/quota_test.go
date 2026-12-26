package pilot

import (
	"context"
	"encoding/json"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// Simulate a durable conditional write shared by independent Lambda invocations.
type memoryStore struct {
	mu   sync.Mutex
	data []byte
	rev  int
	down bool
}

func (s *memoryStore) Load(context.Context) (Ledger, string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var l Ledger
	if s.down {
		return l, "", errPaused
	}
	if len(s.data) == 0 {
		l.Version = 1
	} else if err := json.Unmarshal(s.data, &l); err != nil {
		return l, "", err
	}
	return l, revision(s.rev), nil
}
func revision(n int) string { return time.Unix(int64(n), 0).UTC().Format(time.RFC3339) }
func (s *memoryStore) Replace(_ context.Context, l Ledger, v string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.down {
		return errPaused
	}
	if revision(s.rev) != v {
		return errConflict
	}
	s.data, _ = json.Marshal(l)
	s.rev++
	return nil
}

var baseTime = time.Date(2026, 12, 27, 23, 58, 0, 0, time.UTC)

const testKey = "only-for-isolated-tests-not-a-runtime-key"

func testQuota(s Store) Quota { return Quota{store: s, key: []byte(testKey)} }
func TestFivePerGitHubAccount(t *testing.T) {
	s := new(memoryStore)
	q := testQuota(s)
	ctx := context.Background()
	id := q.account(724681)
	for i := 0; i < 5; i++ {
		outcome := q.take(ctx, id, "secretmarker.example.com", string(rune('a'+i)), authorization{}, baseTime.Add(time.Duration(i)*time.Minute))
		if outcome.Issue != "" || outcome.Remaining != 4-i {
			t.Fatal(i, outcome)
		}
	}
	later := baseTime.Add(7*24*time.Hour - time.Second)
	other := testQuota(s)
	miss := other.take(ctx, id, "new.example.com", "six", authorization{}, later)
	if miss.Issue != "weekly" || miss.Reset != later.Unix()+1 {
		t.Fatal(miss)
	}
	if x := other.take(ctx, other.account(3111), "new.example.com", "seven", authorization{}, later); x.Issue != "" {
		t.Fatal(x)
	}
	if x := q.take(ctx, id, "new.example.com", "eight", authorization{}, later.Add(time.Second)); x.Issue != "" || x.Remaining != 0 {
		t.Fatal(x)
	}
	if strings.Contains(string(s.data), "secretmarker") || strings.Contains(string(s.data), "724681") {
		t.Fatal("identifier stored")
	}
}
func TestQuotaRaceAndReplay(t *testing.T) {
	s := new(memoryStore)
	q := testQuota(s)
	ctx := context.Background()
	var wins atomic.Int32
	var wg sync.WaitGroup
	for i := 0; i < 55; i++ {
		wg.Go(func() {
			other := testQuota(s)
			if other.take(ctx, q.account(42), "permitted.example.org", revision(i), authorization{}, baseTime).Issue == "" {
				wins.Add(1)
			}
		})
	}
	wg.Wait()
	if wins.Load() != 5 {
		t.Fatal(wins.Load())
	}
	for i := 0; i < 3; i++ {
		x := q.take(ctx, q.account(43), "other.example.org", "same-nonce", authorization{}, baseTime)
		if (i == 0) != (x.Issue == "") {
			t.Fatal(x)
		}
	}
	if x := q.take(ctx, "", "x", "y", authorization{}, baseTime); x.Issue != "login" {
		t.Fatal(x)
	}
	s.down = true
	if x := q.take(ctx, q.account(43), "x", "y", authorization{}, baseTime); x.Issue != "paused" {
		t.Fatal(x)
	}
}
func TestGlobalAndPurge(t *testing.T) {
	s := new(memoryStore)
	q := testQuota(s)
	ctx := context.Background()
	for i := 1; i <= dailyMax; i++ {
		x := q.take(ctx, q.account(int64(i)), revision(i), revision(i), authorization{}, baseTime)
		if x.Issue != "" {
			t.Fatal(x)
		}
	}
	if x := q.take(ctx, q.account(999), "x", "y", authorization{}, baseTime); x.Issue != "paused" {
		t.Fatal(x)
	}
	next := baseTime.Add(7*24*time.Hour + time.Second)
	if x := q.take(ctx, q.account(999), "x", "y", authorization{}, next); x.Issue != "" {
		t.Fatal(x)
	}
	l, _, _ := s.Load(ctx)
	if len(l.Entries) != 1 {
		t.Fatal("expired state retained")
	}
	l.MonthCount = monthlyMax
	s.data, _ = json.Marshal(l)
	if x := q.take(ctx, q.account(1000), "x", "new", authorization{}, next); x.Issue != "paused" {
		t.Fatal(x)
	}
}

func TestGlobalOriginStop(t *testing.T) {
	ctx := context.Background()
	s := new(memoryStore)
	at := baseTime
	if !Admit(ctx, s, at) {
		t.Fatal("first")
	}
	l, v, _ := s.Load(ctx)
	if l.DayRequests != 1 || l.MonthRequests != 1 || l.MonthCount != 0 || len(l.Entries) != 0 {
		t.Fatal("request stored identity or consumed a test")
	}
	l.DayRequests = requestsPerDay - 1
	if s.Replace(ctx, l, v) != nil || !Admit(ctx, s, at) || Admit(ctx, s, at) {
		t.Fatal("daily request ceiling")
	}
	tomorrow := at.Add(24 * time.Hour)
	if !Admit(ctx, s, tomorrow) {
		t.Fatal("day rollover")
	}
	l, v, _ = s.Load(ctx)
	if l.DayRequests != 1 || l.MonthRequests != 3 {
		t.Fatal("incorrect rollover")
	}
	l.MonthRequests = requestsPerMonth
	if s.Replace(ctx, l, v) != nil || Admit(ctx, s, tomorrow) || Admit(ctx, s, tomorrow.Add(24*time.Hour)) {
		t.Fatal("monthly request ceiling")
	}
	if !Admit(ctx, s, at.Add(7*24*time.Hour)) {
		t.Fatal("month rollover")
	}
	l, v, _ = s.Load(ctx)
	l.Stopped = true
	if s.Replace(ctx, l, v) != nil || Admit(ctx, s, at.Add(8*24*time.Hour)) {
		t.Fatal("manual stop failed")
	}
	s.down = true
	if Admit(ctx, s, at) {
		t.Fatal("missing ledger accepted")
	}
}

// A previously deployed ledger contains only TXT-confirmed entries. A retry
// on a new login must keep the original deadline, even after a day rollover.
func TestSevenDayAuthorization(t *testing.T) {
	ctx := context.Background()
	s := new(memoryStore)
	q := testQuota(s)
	id := q.account(71)
	const host = "permitted.example.com"
	if q.take(ctx, id, host, "initial", authorization{}, baseTime).Issue != "" || strings.Contains(string(s.data), "noProof") {
		t.Fatal("old entry shape")
	}
	until := baseTime.Add(7 * 24 * time.Hour).Unix()
	for _, age := range []time.Duration{2 * time.Minute, 25 * time.Hour, 7*24*time.Hour - time.Second} {
		stamp := baseTime.Add(age)
		a := testQuota(s).available(ctx, id, host, "", stamp)
		if a.VerifiedUntil != until || a.Issue != "" {
			t.Fatal(age, a)
		}
		if q.available(ctx, id, "sub."+host, "", stamp).VerifiedUntil != 0 || q.available(ctx, q.account(72), host, "", stamp).VerifiedUntil != 0 {
			t.Fatal("approval not bound to account and exact name")
		}
		if q.take(ctx, id, host, age.String(), authorization{reuseUntil: until}, stamp).Issue != "" {
			t.Fatal("valid repeat failed")
		}
		if q.take(ctx, id, host, age.String(), authorization{reuseUntil: until}, stamp).Issue != "expired" {
			t.Fatal("single-use proof replayed")
		}
	}
	deadline := time.Unix(until, 0)
	if a := q.available(ctx, id, host, "", deadline); a.VerifiedUntil != 0 || a.Remaining != 2 {
		t.Fatal("retest renewed old authorization", a)
	}
	v := s.rev
	if a := q.take(ctx, id, host, "race", authorization{reuseUntil: until}, deadline); a.Issue != "expired" || s.rev != v {
		t.Fatal("stale authorization persisted", a)
	}
	if a := q.take(ctx, id, host, "new-txt", authorization{}, deadline); a.Issue != "" || a.Remaining != 1 {
		t.Fatal("fresh proof rejected", a)
	}
	if a := q.take(ctx, id, host, "last", authorization{reuseUntil: deadline.Add(ownershipWindow).Unix()}, deadline); a.Issue != "" || a.Remaining != 0 {
		t.Fatal("fifth slot", a)
	}
	if a := q.available(ctx, id, host, "", deadline); a.Issue != "weekly" {
		t.Fatal("five per week limit", a)
	}
}

func TestPendingRecordBoundaries(t *testing.T) {
	s := new(memoryStore)
	q, ctx := testQuota(s), context.Background()
	id, host := q.account(65), "permitted.example.com"
	first := q.status(ctx, id, host, "", baseTime, true)
	if !first.newRecord || first.recordExpires != baseTime.Add(168*time.Hour).Unix() || first.Remaining != weeklyMax || first.VerifiedUntil != 0 {
		t.Fatal(first)
	}
	stamp := baseTime.Add(168*time.Hour - time.Second)
	before := s.rev
	next := testQuota(s).status(ctx, id, host, "", stamp, true)
	if next.recordExpires != first.recordExpires || next.newRecord || next.VerifiedUntil != 0 || s.rev != before {
		t.Fatal("pending ticket was extended or treated as verified")
	}
	atExpiry := stamp.Add(time.Second)
	if !Admit(ctx, s, atExpiry) {
		t.Fatal("admission")
	}
	l, _, _ := s.Load(ctx)
	if len(l.Pending) != 0 || len(l.Entries) != 0 || l.DayCount != 0 || l.MonthCount != 0 {
		t.Fatal("expired ticket retained or charged")
	}
	fresh := testQuota(s).status(ctx, id, host, "", atExpiry, true)
	if !fresh.newRecord || fresh.recordExpires != atExpiry.Add(168*time.Hour).Unix() {
		t.Fatal(fresh)
	}
}

func TestDailyDomainLimitIndependentOfApproval(t *testing.T) {
	q, ctx := testQuota(new(memoryStore)), context.Background()
	host := "permitted.example.com"
	for i := 1; i <= domainMax; i++ {
		if got := q.take(ctx, q.account(int64(i)), host, revision(i), authorization{}, baseTime); got.Issue != "" {
			t.Fatal(got)
		}
	}
	id := q.account(1)
	if x := q.available(ctx, id, host, "", baseTime.Add(24*time.Hour-time.Second)); x.Issue != "domain" {
		t.Fatal("hostname quota was bypassed")
	}
	if x := q.available(ctx, id, host, "", baseTime.Add(24*time.Hour)); x.Issue != "" || x.VerifiedUntil != baseTime.Add(168*time.Hour).Unix() {
		t.Fatal("daily quota outlived its own window", x)
	}
}

func TestLedgerSpace(t *testing.T) {
	q := testQuota(new(memoryStore))
	l := Ledger{Version: 1, Pending: map[string]int64{}}
	for i := 0; i < maxPending; i++ {
		id := q.account(int64(i + 1))
		l.Pending[q.pair(id, "host")] = baseTime.Add(recordWindow).Unix()
		if i < dailyMax*8 {
			l.Entries = append(l.Entries, entry{At: baseTime.Unix(), ID: id, Domain: id, Nonce: id, NoProof: true})
		}
	}
	raw, err := json.Marshal(l)
	if err != nil || len(raw) > 256*1024-1024 {
		t.Fatal("exceeds production ledger size", len(raw))
	}
}
