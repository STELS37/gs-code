// Universal Zero-Libc Durable Lease Queue Engine in Pure-GS.
// Shared platform primitive for async workers, webhooks, SMS/bot relays, and task pipelines.
// Region ABI (2048 i32 words, 5 scalars):
//   Slots: 128 slots x 12 words in s[0..1535] (slot i starts at base = i * 12):
//     +0: id              (positive item id, 0 = empty)
//     +1: dedup_hi        (high 31-bit idempotency key)
//     +2: dedup_lo        (low 31-bit idempotency key)
//     +3: state           (0=empty, 1=queued, 2=leased, 3=sent, 4=dead)
//     +4: attempts        (claim count)
//     +5: max_attempts    (1..1000, default 10)
//     +6: next_due_at     (unix sec)
//     +7: lease_until     (unix sec)
//     +8: progress_offset (monotonic chunk/step progress)
//     +9: last_err        (last error code)
//     +10: created_at     (unix sec)
//     +11: updated_at     (unix sec)
//   Result header in s[2000..2015]:
//     s[2000]: ok (1=success, 0=error)
//     s[2001]: err_code (0=ok, 1=bad_mode, 2=queue_full, 3=not_found, 4=bad_state, 5=non_monotonic, 6=no_due_item)
//     s[2002]: slot_index (-1 if none)
//     s[2003]: item_id
//     s[2004]: aux0 (enqueue: dedup_hit 0/1; claim: attempts; fail: next_delay_sec; stats: queued_count)
//     s[2005]: aux1 (stats: leased_count)
//     s[2006]: aux2 (stats: expired_lease_count)
//     s[2007]: aux3 (stats: sent_count)
//     s[2008]: aux4 (stats: dead_count)
//     s[2009]: aux5 (stats: next_wake_ms clamped [100..20000])
//   Scratch: s[2020..2029]
// Scalars:
//   mode=0 ENQUEUE  : a=id, b=dedup_hi, c=dedup_lo, d=now_sec, e=max_attempts (pass e via s[1999] or default 10; 5th scalar = max_attempts? Wait: 5 scalars = mode, a, b, c, d!)
//   Note: 5 scalars are (mode, a, b, c, d):
//     mode=0 ENQUEUE  : a=id, b=dedup_hi, c=dedup_lo, d=now_sec (optional max_attempts in s[1999], 0->10)
//     mode=1 CLAIM    : a=now_sec, b=lease_ttl_sec (0->180), c=0, d=0
//     mode=2 PROGRESS : a=slot, b=new_offset, c=now_sec, d=lease_ttl_sec (0->180)
//     mode=3 ACK      : a=slot, b=now_sec, c=0, d=0
//     mode=4 FAIL     : a=slot, b=err_code, c=now_sec, d=retry_after_sec (0=exp backoff)
//     mode=5 STATS    : a=now_sec, b=0, c=0, d=0

fn dq_fail(s:ints, err:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s, 2000, 0), 2001, err), 2002, -1), 2003, 0);

fn dq_ok(s:ints, slot:int, item_id:int, aux0:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s, 2000, 1), 2001, 0), 2002, slot), 2003, item_id), 2004, aux0);

fn dq_clamp(v:int, lo:int, hi:int)->int =
  v < lo ? lo : v > hi ? hi : v;

fn dq_exp_backoff(attempts:int)->int =
  let p = dq_clamp(attempts, 1, 9) in
  let base = p == 1 ? 8 :
             p == 2 ? 16 :
             p == 3 ? 32 :
             p == 4 ? 64 :
             p == 5 ? 128 :
             p == 6 ? 256 :
             p == 7 ? 512 :
             p == 8 ? 900 : 900 in
  base;

// Scan for existing dedup match (store in s[2020]) or first free slot (store in s[2021]).
fn dq_enq_scan_step(s:ints, i:int, dhi:int, dlo:int)->ints =
  let base = i * 12 in
  let st = ints_get(s, base + 3, 0) in
  let s1 = st == 0 && ints_get(s, 2021, -1) < 0 ? ints_set(s, 2021, i) : s in
  st != 0 && ints_get(s1, 2020, -1) < 0 &&
    ints_get(s1, base + 1, 0) == dhi && ints_get(s1, base + 2, 0) == dlo
    ? ints_set(s1, 2020, i) : s1;

fn dq_enqueue(s:ints, item_id:int, dhi:int, dlo:int, now:int)->ints =
  item_id <= 0 ? dq_fail(s, 4) :
  let s0 = ints_set(ints_set(s, 2020, -1), 2021, -1) in
  let s1 = iterate(dq_enq_scan_step, 128, s0, dhi, dlo) in
  let dup = ints_get(s1, 2020, -1) in
  dup >= 0 ? dq_ok(s1, dup, ints_get(s1, dup * 12, 0), 1) :
  let free_slot = ints_get(s1, 2021, -1) in
  free_slot < 0 ? dq_fail(s1, 2) :
  let raw_max = ints_get(s1, 1999, 0) in
  let max_att = raw_max > 0 ? dq_clamp(raw_max, 1, 1000) : 10 in
  let base = free_slot * 12 in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, base, item_id), base + 1, dhi), base + 2, dlo), base + 3, 1) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, base + 4, 0), base + 5, max_att), base + 6, now), base + 7, 0) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, base + 8, 0), base + 9, 0), base + 10, now), base + 11, now) in
  dq_ok(s4, free_slot, item_id, 0);

// Claim lowest-id eligible slot: state==1 && next_due_at<=now OR state==2 && lease_until<=now.
// s[2020]=best_slot, s[2021]=best_id
fn dq_claim_scan_step(s:ints, i:int, now:int)->ints =
  let base = i * 12 in
  let st = ints_get(s, base + 3, 0) in
  let due = (st == 1 && ints_get(s, base + 6, 0) <= now) ||
            (st == 2 && ints_get(s, base + 7, 0) <= now) ? 1 : 0 in
  due == 0 ? s :
  let cid = ints_get(s, base, 0) in
  let best = ints_get(s, 2020, -1) in
  let best_id = ints_get(s, 2021, 0) in
  best < 0 || cid < best_id ? ints_set(ints_set(s, 2020, i), 2021, cid) : s;

fn dq_claim(s:ints, now:int, ttl_in:int)->ints =
  let ttl = ttl_in > 0 ? dq_clamp(ttl_in, 5, 86400) : 180 in
  let s0 = ints_set(ints_set(s, 2020, -1), 2021, 0) in
  let s1 = iterate(dq_claim_scan_step, 128, s0, now) in
  let best = ints_get(s1, 2020, -1) in
  best < 0 ? dq_fail(s1, 6) :
  let base = best * 12 in
  let cid = ints_get(s1, base, 0) in
  let att = ints_get(s1, base + 4, 0) + 1 in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, base + 3, 2), base + 4, att), base + 7, now + ttl), base + 11, now) in
  dq_ok(s2, best, cid, att);

fn dq_progress(s:ints, slot:int, new_off:int, now:int, ttl_in:int)->ints =
  slot < 0 || slot >= 128 ? dq_fail(s, 3) :
  let base = slot * 12 in
  ints_get(s, base + 3, 0) != 2 ? dq_fail(s, 4) :
  let cur_off = ints_get(s, base + 8, 0) in
  new_off <= cur_off ? dq_fail(s, 5) :
  let ttl = ttl_in > 0 ? dq_clamp(ttl_in, 5, 86400) : 180 in
  let cid = ints_get(s, base, 0) in
  let s1 = ints_set(ints_set(ints_set(s, base + 8, new_off), base + 7, now + ttl), base + 11, now) in
  dq_ok(s1, slot, cid, new_off);

fn dq_ack(s:ints, slot:int, now:int)->ints =
  slot < 0 || slot >= 128 ? dq_fail(s, 3) :
  let base = slot * 12 in
  ints_get(s, base + 3, 0) != 2 ? dq_fail(s, 4) :
  let cid = ints_get(s, base, 0) in
  let s1 = ints_set(ints_set(ints_set(s, base + 3, 3), base + 7, 0), base + 11, now) in
  dq_ok(s1, slot, cid, 0);

fn dq_fail_item(s:ints, slot:int, err_code:int, now:int, retry_after:int)->ints =
  slot < 0 || slot >= 128 ? dq_fail(s, 3) :
  let base = slot * 12 in
  ints_get(s, base + 3, 0) != 2 ? dq_fail(s, 4) :
  let cid = ints_get(s, base, 0) in
  let att = ints_get(s, base + 4, 0) in
  let max_att = ints_get(s, base + 5, 10) in
  let exp_d = dq_exp_backoff(att) in
  let raw_d = retry_after > exp_d ? retry_after : exp_d in
  let delay = dq_clamp(raw_d, 3, 86400) in
  let is_dead = att >= max_att ? 1 : 0 in
  let next_st = is_dead == 1 ? 4 : 1 in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, base + 3, next_st), base + 6, now + delay), base + 7, 0), base + 9, err_code) in
  let s2 = ints_set(s1, base + 11, now) in
  dq_ok(s2, slot, cid, is_dead == 1 ? 0 : delay);

// Stats scan: s[2004]=queued, s[2005]=leased, s[2006]=expired, s[2007]=sent, s[2008]=dead, s[2020]=min_wait_sec (-1 none)
fn dq_stats_min_wait(s:ints, rem:int)->ints =
  let cur_min = ints_get(s, 2020, -1) in
  cur_min < 0 || rem < cur_min ? ints_set(s, 2020, rem) : s;

fn dq_stats_queued(s:ints, base:int, now:int)->ints =
  let due = ints_get(s, base + 6, 0) in
  let rem = due > now ? due - now : 0 in
  dq_stats_min_wait(ints_set(s, 2004, ints_get(s, 2004, 0) + 1), rem);

fn dq_stats_leased(s:ints, base:int, now:int)->ints =
  let lu = ints_get(s, base + 7, 0) in
  let rem = lu > now ? lu - now : 0 in
  let exp_add = lu <= now ? 1 : 0 in
  let s1 = ints_set(s, 2005, ints_get(s, 2005, 0) + 1) in
  let s2 = ints_set(s1, 2006, ints_get(s1, 2006, 0) + exp_add) in
  dq_stats_min_wait(s2, rem);

fn dq_stats_step(s:ints, i:int, now:int)->ints =
  let base = i * 12 in
  let st = ints_get(s, base + 3, 0) in
  st == 0 ? s :
  st == 1 ? dq_stats_queued(s, base, now) :
  st == 2 ? dq_stats_leased(s, base, now) :
  st == 3 ? ints_set(s, 2007, ints_get(s, 2007, 0) + 1) :
  st == 4 ? ints_set(s, 2008, ints_get(s, 2008, 0) + 1) : s;

fn dq_stats(s:ints, now:int)->ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0) in
  let s1 = iterate(dq_stats_step, 128, ints_set(s0, 2020, -1), now) in
  let min_s = ints_get(s1, 2020, -1) in
  let wake_ms = min_s < 0 ? 20000 : dq_clamp(min_s * 1000, 100, 20000) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s1, 2000, 1), 2001, 0), 2002, -1), 2003, 0), 2009, wake_ms);

fn durable_queue_protocol(s:ints, mode:int, a:int, b:int, c:int, d:int)->ints =
  ints_len(s) < 2048 ? dq_fail(s, 1) :
  mode == 0 ? dq_enqueue(s, a, b, c, d) :
  mode == 1 ? dq_claim(s, a, b) :
  mode == 2 ? dq_progress(s, a, b, c, d) :
  mode == 3 ? dq_ack(s, a, b) :
  mode == 4 ? dq_fail_item(s, a, b, c, d) :
  mode == 5 ? dq_stats(s, a) :
  dq_fail(s, 1);
