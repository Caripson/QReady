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
		outcome := q.take(ctx, id, "secretmarker.example.com", string(rune('a'+i)), baseTime.Add(time.Duration(i)*time.Minute))
		if outcome.Issue != "" || outcome.Remaining != 4-i {
			t.Fatal(i, outcome)
		}
	}
	later := baseTime.Add(7*24*time.Hour - time.Second)
	other := testQuota(s)
	miss := other.take(ctx, id, "new.example.com", "six", later)
	if miss.Issue != "weekly" || miss.Reset != later.Unix()+1 {
		t.Fatal(miss)
	}
	if x := other.take(ctx, other.account(3111), "new.example.com", "seven", later); x.Issue != "" {
		t.Fatal(x)
	}
	if x := q.take(ctx, id, "new.example.com", "eight", later.Add(time.Second)); x.Issue != "" || x.Remaining != 0 {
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
			if other.take(ctx, q.account(42), "permitted.example.org", revision(i), baseTime).Issue == "" {
				wins.Add(1)
			}
		})
	}
	wg.Wait()
	if wins.Load() != 5 {
		t.Fatal(wins.Load())
	}
	for i := 0; i < 3; i++ {
		x := q.take(ctx, q.account(43), "other.example.org", "same-nonce", baseTime)
		if (i == 0) != (x.Issue == "") {
			t.Fatal(x)
		}
	}
	if x := q.take(ctx, "", "x", "y", baseTime); x.Issue != "login" {
		t.Fatal(x)
	}
	s.down = true
	if x := q.take(ctx, q.account(43), "x", "y", baseTime); x.Issue != "paused" {
		t.Fatal(x)
	}
}
func TestGlobalAndPurge(t *testing.T) {
	s := new(memoryStore)
	q := testQuota(s)
	ctx := context.Background()
	for i := 1; i <= dailyMax; i++ {
		x := q.take(ctx, q.account(int64(i)), revision(i), revision(i), baseTime)
		if x.Issue != "" {
			t.Fatal(x)
		}
	}
	if x := q.take(ctx, q.account(999), "x", "y", baseTime); x.Issue != "paused" {
		t.Fatal(x)
	}
	next := baseTime.Add(7*24*time.Hour + time.Second)
	if x := q.take(ctx, q.account(999), "x", "y", next); x.Issue != "" {
		t.Fatal(x)
	}
	l, _, _ := s.Load(ctx)
	if len(l.Entries) != 1 {
		t.Fatal("expired state retained")
	}
	l.MonthCount = monthlyMax
	s.data, _ = json.Marshal(l)
	if x := q.take(ctx, q.account(1000), "x", "new", next); x.Issue != "paused" {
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
