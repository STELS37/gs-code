// GlobalSystem AI Cloud Orders — Runtime Supervisor & Lifecycle Gate (Pure-GS Zero-Libc)
// Target subsystem: selfhost-pure-gs/integrations/ai-cloud-orders-runtime/
// Layers above: pg_boss_pg_wire_dispatcher.{gs,elf} (72e74df6) & ai_cloud_orders_shadow_contract_gate.{gs,elf} (e85d7aff)
// Compile flags: --det-compile --regions 1 --scalars 0 --geo 8192,0,0 --region-result
//
// Input descriptor slot s[0..31]:
//   All zeros -> built-in canonical runtime supervisor selftest (32 checks).
//   s[0] == 1095717460 (0x414F5254 "AORT") -> validate caller supervisor snapshot & emit tick plan.
//
// Snapshot fields s[0..25]:
//   s[0]  magic (1095717460 = "AORT")
//   s[1]  contract_version (1)
//   s[2]  pg_major (16)
//   s[3]  pg_minor (16)
//   s[4]  pgboss_schema_ver (46)
//   s[5]  pgboss_state_count (6, NO expired)
//   s[6]  auth_ok (1)
//   s[7]  worker_state (0=INIT,1=STARTING,2=IDLE,3=CLAIMING,4=LEASED,5=RUNNING,6=RETRY_WAIT,7=DLQ,8=DRAINING,9=STOPPED,99=ERROR)
//   s[8]  event_code (0=TICK,1=START_OK,2=CLAIM,3=LEASE_OK,4=RUN,5=COMPLETE,6=FAIL_RETRY,7=FAIL_FATAL,8=RENEW_LEASE,9=STOP_SIG,10=DRAIN_DONE,11=DRAIN_TIMEOUT)
//   s[9]  signal_code (0=NONE,1=SIGHUP,2=SIGINT,10=SIGUSR1,15=SIGTERM)
//   s[10] now_ms
//   s[11] last_ts_ms
//   s[12] last_hb_ms
//   s[13] lease_expires_ms
//   s[14] lease_gen_cur
//   s[15] lease_gen_next
//   s[16] owner_token_ok (1/0)
//   s[17] retry_count
//   s[18] retry_limit
//   s[19] queue_id (0..11 allowlisted)
//   s[20] queue_count (>=12)
//   s[21] timer_hb_ms (10000)
//   s[22] timer_probe_ms (30000)
//   s[23] timer_pool_probe_ms (30000)
//   s[24] timer_earnings_ms (60000)
//   s[25] drain_timeout_ms (45000)
//
// Supervisor transition plan output s[7920..7927]:
//   s[7920] next_state
//   s[7921] err_code (0=OK,1=BAD_TRANS,2=CLOCK_REGR,3=HB_STALE,4=BAD_LEASE,5=BAD_QUEUE,6=DRAIN_TIMEOUT,7=SCHEMA_DRIFT,8=DEAD_LETTER,9=AUTH_FAIL)
//   s[7922] accept_new_claims (1/0)
//   s[7923] renew_needed (1/0)
//   s[7924] health_ok (1/0)
//   s[7925] computed_backoff_ms
//   s[7926] dlq_routed (1/0)
//   s[7927] reload_pending (1/0)
//
// Per-check status vector s[7872..7903] (1=PASS, 0=FAIL for checks 1..32).
//
// Gate summary s[7936..7947]:
//   s[7936] ok (1 = ALL PASS, 0 = FAIL)
//   s[7937] checks_passed (32)
//   s[7938] checks_total (32)
//   s[7939] first_fail_id (0 = none)
//   s[7940] fsm_group_ok (checks 1..6)
//   s[7941] lease_hb_group_ok (checks 7..12)
//   s[7942] backoff_dlq_group_ok (checks 13..18)
//   s[7943] signal_drain_group_ok (checks 19..23)
//   s[7944] timer_queue_group_ok (checks 24..26)
//   s[7945] neg_failclosed_group_ok (checks 27..32)
//   s[7946] magic (1095717460 = "AORT")
//   s[7947] version (1)

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn c_magic_ver(magic:int, ver:int) -> int =
  (magic == 1095717460 && ver == 1) ? 1 : 0;

fn c_schema_anchor(pg_maj:int, pg_min:int, pgb_ver:int, states:int, auth_ok:int) -> int =
  (pg_maj == 16 && pg_min >= 16 && pgb_ver == 46 && states == 6 && auth_ok == 1) ? 1 : 0;

// Worker lifecycle state transitions:
// 0=INIT, 1=STARTING, 2=IDLE, 3=CLAIMING, 4=LEASED, 5=RUNNING,
// 6=RETRY_WAIT, 7=DLQ, 8=DRAINING, 9=STOPPED, 99=ERROR
// Events:
// 0=TICK, 1=START_OK, 2=CLAIM, 3=LEASE_OK, 4=RUN, 5=COMPLETE,
// 6=FAIL_RETRY, 7=FAIL_FATAL, 8=RENEW_LEASE, 9=STOP_SIG,
// 10=DRAIN_DONE, 11=DRAIN_TIMEOUT
fn sup_step(st:int, ev:int, retry_cnt:int, retry_lim:int) -> int =
  (st == 0 && ev == 0) ? 1 :
  ((st == 1 && ev == 1) ? 2 :
  ((st == 1 && ev == 9) ? 9 :
  ((st == 2 && ev == 2) ? 3 :
  ((st == 2 && ev == 9) ? 9 :
  ((st == 3 && ev == 3) ? 4 :
  ((st == 3 && ev == 9) ? 8 :
  ((st == 4 && ev == 4) ? 5 :
  ((st == 4 && ev == 9) ? 8 :
  ((st == 5 && ev == 5) ? 2 :
  ((st == 5 && ev == 8) ? 5 :
  ((st == 5 && ev == 6) ? ((retry_cnt + 1 >= retry_lim) ? 7 : 6) :
  ((st == 5 && ev == 7) ? 7 :
  ((st == 5 && ev == 9) ? 8 :
  ((st == 6 && ev == 2) ? 3 :
  ((st == 6 && ev == 9) ? 9 :
  ((st == 8 && ev == 10) ? 9 :
  ((st == 8 && ev == 11) ? 9 :
  ((st == 8 && ev == 5) ? 9 : 99))))))))))))))))));

fn sup_transition_ok(st:int, ev:int, retry_cnt:int, retry_lim:int, expect:int) -> int =
  (sup_step(st, ev, retry_cnt, retry_lim) == expect) ? 1 : 0;

// Signal handling: returns action code
// 0=NONE, 1=RELOAD_FLAG, 2=HEALTH_SNAPSHOT, 3=STOP_IMMEDIATE, 4=ENTER_DRAIN, 99=UNKNOWN_SIG
fn sig_action(st:int, sig:int) -> int =
  (sig == 0) ? 0 :
  ((sig == 1) ? 1 :
  ((sig == 10) ? 2 :
  ((sig == 2 || sig == 15) ? ((st == 3 || st == 4 || st == 5) ? 4 : 3) : 99)));

// Exponential backoff with i32 overflow guard and cap=300000ms.
fn pow2_cap(attempt:int) -> int =
  (attempt <= 0) ? 1 :
  ((attempt == 1) ? 2 :
  ((attempt == 2) ? 4 :
  ((attempt == 3) ? 8 :
  ((attempt == 4) ? 16 :
  ((attempt == 5) ? 32 :
  ((attempt == 6) ? 64 :
  ((attempt == 7) ? 128 :
  ((attempt == 8) ? 256 : 512))))))));

fn backoff_base_ms(attempt:int) -> int =
  let raw = (attempt >= 9) ? 300000 : (1000 * pow2_cap(attempt)) in
  (raw > 300000) ? 300000 : raw;

fn jitter_ms(job_id:int, attempt:int) -> int =
  let h = ((job_id * 17 + attempt * 31) & 255) in
  (h > 250) ? 250 : h;

fn backoff_total_ms(attempt:int, job_id:int) -> int =
  let t = backoff_base_ms(attempt) + jitter_ms(job_id, attempt) in
  (t > 300000) ? 300000 : t;

// Split-plane lease fencing & heartbeat freshness (per G4)
fn clock_ok(now_ms:int, last_ts_ms:int) -> int =
  (now_ms >= last_ts_ms && now_ms >= 0 && last_ts_ms >= 0) ? 1 : 0;

fn hb_fresh(now_ms:int, last_hb_ms:int) -> int =
  (clock_ok(now_ms, last_hb_ms) == 1 && (now_ms - last_hb_ms) <= 30000) ? 1 : 0;

fn lease_valid(now_ms:int, exp_ms:int, gen_cur:int, gen_next:int, tok_ok:int) -> int =
  (tok_ok == 1 && gen_cur >= 1 && gen_next > gen_cur && exp_ms > now_ms) ? 1 : 0;

fn lease_renew_needed(now_ms:int, exp_ms:int) -> int =
  (exp_ms > now_ms && (exp_ms - now_ms) <= 20000) ? 1 : 0;

// DLQ routing: returns 1 if job must route to DLQ
fn should_dlq(retry_cnt:int, retry_lim:int, fatal_err:int) -> int =
  (fatal_err == 1 || retry_cnt >= retry_lim || retry_lim <= 0) ? 1 : 0;

// Queue allowlist (>=12 canonical queues, id 0..11)
fn queue_allowed(qid:int, qcnt:int) -> int =
  (qcnt >= 12 && qid >= 0 && qid < qcnt) ? 1 : 0;

// 4-slot timer intervals matching order-worker.js (G7)
fn timers_ok(hb:int, probe:int, pool_probe:int, earnings:int) -> int =
  (hb == 10000 && probe == 30000 && pool_probe == 30000 && earnings == 60000) ? 1 : 0;

fn drain_ok(timeout_ms:int) -> int =
  (timeout_ms >= 5000 && timeout_ms <= 60000) ? 1 : 0;

fn health_check(auth_ok:int, schema_ok:int, clk_ok:int, hb_ok:int, st:int) -> int =
  (auth_ok == 1 && schema_ok == 1 && clk_ok == 1 && hb_ok == 1 && st != 99) ? 1 : 0;

fn seed_baseline(s:ints) -> ints =
  let a = w(w(w(w(w(w(w(s, 0, 1095717460), 1, 1), 2, 16), 3, 16), 4, 46), 5, 6), 6, 1) in
  let b = w(w(w(w(w(w(w(a, 7, 5), 8, 8), 9, 0), 10, 50000), 11, 45000), 12, 42000), 13, 65000) in
  let c = w(w(w(w(w(w(w(b, 14, 7), 15, 8), 16, 1), 17, 1), 18, 5), 19, 2), 20, 12) in
  w(w(w(w(w(c, 21, 10000), 22, 30000), 23, 30000), 24, 60000), 25, 45000);

fn ff_pick(cur:int, id:int, cond:int) -> int = (cur != 0 || cond == 1) ? cur : id;

fn write_plan(s:ints) -> ints =
  let st = ints_get(s, 7, 0) in
  let ev = ints_get(s, 8, 0) in
  let sig = ints_get(s, 9, 0) in
  let now_ms = ints_get(s, 10, 0) in
  let last_ts = ints_get(s, 11, 0) in
  let last_hb = ints_get(s, 12, 0) in
  let exp_ms = ints_get(s, 13, 0) in
  let gen_cur = ints_get(s, 14, 0) in
  let gen_next = ints_get(s, 15, 0) in
  let tok_ok = ints_get(s, 16, 0) in
  let rcnt = ints_get(s, 17, 0) in
  let rlim = ints_get(s, 18, 0) in
  let qid = ints_get(s, 19, 0) in
  let qcnt = ints_get(s, 20, 0) in
  let auth_ok = ints_get(s, 6, 0) in
  let sch_ok = c_schema_anchor(ints_get(s, 2, 0), ints_get(s, 3, 0), ints_get(s, 4, 0), ints_get(s, 5, 0), auth_ok) in
  let clk = clock_ok(now_ms, last_ts) in
  let hb = hb_fresh(now_ms, last_hb) in
  let lv = lease_valid(now_ms, exp_ms, gen_cur, gen_next, tok_ok) in
  let sa = sig_action(st, sig) in
  let nxt = (sa == 3) ? 9 : ((sa == 4) ? 8 : sup_step(st, ev, rcnt, rlim)) in
  let err = (auth_ok == 0) ? 9 :
            ((sch_ok == 0) ? 7 :
            ((clk == 0) ? 2 :
            ((hb == 0) ? 3 :
            ((lv == 0 && (st == 4 || st == 5)) ? 4 :
            ((queue_allowed(qid, qcnt) == 0) ? 5 :
            ((ev == 11) ? 6 :
            ((nxt == 7) ? 8 :
            ((nxt == 99) ? 1 : 0)))))))) in
  let accept = (nxt == 2 && sa != 3 && sa != 4 && err == 0) ? 1 : 0 in
  let renew = lease_renew_needed(now_ms, exp_ms) in
  let hok = health_check(auth_ok, sch_ok, clk, hb, nxt) in
  let bo = backoff_total_ms(rcnt, qid + 1) in
  let dlq = (nxt == 7) ? 1 : 0 in
  let rel = (sa == 1) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s, 7920, nxt), 7921, err), 7922, accept), 7923, renew), 7924, hok), 7925, bo), 7926, dlq), 7927, rel);

fn run_checks(s:ints) -> ints =
  // Group 1: FSM & Anchor Contract (1..6)
  let k1 = c_magic_ver(ints_get(s, 0, 0), ints_get(s, 1, 0)) in
  let k2 = c_schema_anchor(ints_get(s, 2, 0), ints_get(s, 3, 0), ints_get(s, 4, 0), ints_get(s, 5, 0), ints_get(s, 6, 0)) in
  let k3 = sup_transition_ok(0, 0, 0, 5, 1) & sup_transition_ok(1, 1, 0, 5, 2) in
  let k4 = sup_transition_ok(2, 2, 0, 5, 3) & sup_transition_ok(3, 3, 0, 5, 4) in
  let k5 = sup_transition_ok(4, 4, 0, 5, 5) & sup_transition_ok(5, 5, 0, 5, 2) in
  let k6 = sup_transition_ok(5, 8, 1, 5, 5) & sup_transition_ok(6, 2, 1, 5, 3) in

  // Group 2: Lease Renewal, Split-Plane Fencing & Heartbeat (7..12)
  let k7  = clock_ok(ints_get(s, 10, 0), ints_get(s, 11, 0)) in
  let k8  = hb_fresh(ints_get(s, 10, 0), ints_get(s, 12, 0)) in
  let k9  = lease_valid(ints_get(s, 10, 0), ints_get(s, 13, 0), ints_get(s, 14, 0), ints_get(s, 15, 0), ints_get(s, 16, 0)) in
  let k10 = (lease_renew_needed(50000, 65000) == 1 && lease_renew_needed(50000, 90000) == 0) ? 1 : 0 in
  let k11 = (lease_valid(50000, 65000, 7, 7, 1) == 0 && lease_valid(50000, 65000, 7, 6, 1) == 0) ? 1 : 0 in
  let k12 = health_check(1, 1, k7, k8, ints_get(s, 7, 0)) in

  // Group 3: Backoff, Retry & Dead-Letter Queue (13..18)
  let k13 = (backoff_base_ms(0) == 1000 && backoff_base_ms(1) == 2000 && backoff_base_ms(3) == 8000) ? 1 : 0 in
  let k14 = (backoff_base_ms(8) == 256000 && backoff_base_ms(9) == 300000 && backoff_base_ms(20) == 300000) ? 1 : 0 in
  let k15 = (backoff_total_ms(15, 42) == 300000 && backoff_total_ms(0, 7) >= 1000 && backoff_total_ms(0, 7) <= 1250) ? 1 : 0 in
  let k16 = sup_transition_ok(5, 6, 1, 5, 6) & sup_transition_ok(5, 6, 4, 5, 7) in
  let k17 = (should_dlq(5, 5, 0) == 1 && should_dlq(0, 5, 1) == 1 && should_dlq(2, 5, 0) == 0) ? 1 : 0 in
  let k18 = sup_transition_ok(5, 7, 0, 5, 7) in

  // Group 4: Signal Handling & Graceful Shutdown Drain (19..23)
  let k19 = (sig_action(2, 15) == 3 && sig_action(1, 2) == 3) ? 1 : 0 in
  let k20 = (sig_action(5, 15) == 4 && sig_action(4, 2) == 4 && sig_action(3, 15) == 4) ? 1 : 0 in
  let k21 = (sig_action(5, 1) == 1 && sig_action(5, 10) == 2) ? 1 : 0 in
  let k22 = sup_transition_ok(8, 10, 0, 5, 9) & sup_transition_ok(8, 11, 0, 5, 9) & sup_transition_ok(8, 5, 0, 5, 9) in
  let k23 = drain_ok(ints_get(s, 25, 0)) in

  // Group 5: 4-Slot Timer Wiring & Multi-Queue Allowlist (24..26)
  let k24 = timers_ok(ints_get(s, 21, 0), ints_get(s, 22, 0), ints_get(s, 23, 0), ints_get(s, 24, 0)) in
  let k25 = queue_allowed(ints_get(s, 19, 0), ints_get(s, 20, 0)) in
  let k26 = (queue_allowed(0, 12) == 1 && queue_allowed(11, 12) == 1 && queue_allowed(12, 12) == 0 && queue_allowed(0 - 1, 12) == 0) ? 1 : 0 in

  // Group 6: Negative Fail-Closed Checks (27..32)
  let k27 = (sup_step(7, 2, 0, 5) == 99 && sup_step(7, 5, 0, 5) == 99 && sup_step(7, 8, 0, 5) == 99) ? 1 : 0 in
  let k28 = (sup_step(9, 2, 0, 5) == 99 && sup_step(2, 5, 0, 5) == 99) ? 1 : 0 in
  let k29 = (clock_ok(44999, 45000) == 0 && hb_fresh(80000, 49999) == 0) ? 1 : 0 in
  let k30 = (lease_valid(50000, 50000, 1, 2, 1) == 0 && lease_valid(50000, 65000, 1, 2, 0) == 0) ? 1 : 0 in
  let k31 = (c_schema_anchor(15, 16, 46, 6, 1) == 0 && c_schema_anchor(16, 16, 45, 6, 1) == 0 && c_schema_anchor(16, 16, 46, 7, 1) == 0) ? 1 : 0 in
  let k32 = (sig_action(5, 99) == 99 && timers_ok(5000, 30000, 30000, 60000) == 0 && drain_ok(1000) == 0) ? 1 : 0 in

  let g1 = k1 & k2 & k3 & k4 & k5 & k6 in
  let g2 = k7 & k8 & k9 & k10 & k11 & k12 in
  let g3 = k13 & k14 & k15 & k16 & k17 & k18 in
  let g4 = k19 & k20 & k21 & k22 & k23 in
  let g5 = k24 & k25 & k26 in
  let g6 = k27 & k28 & k29 & k30 & k31 & k32 in
  let passed = k1+k2+k3+k4+k5+k6+k7+k8+k9+k10+k11+k12+k13+k14+k15+k16+k17+k18+k19+k20+k21+k22+k23+k24+k25+k26+k27+k28+k29+k30+k31+k32 in

  let f1  = ff_pick(0, 1, k1) in   let f2  = ff_pick(f1, 2, k2) in   let f3  = ff_pick(f2, 3, k3) in   let f4  = ff_pick(f3, 4, k4) in
  let f5  = ff_pick(f4, 5, k5) in  let f6  = ff_pick(f5, 6, k6) in   let f7  = ff_pick(f6, 7, k7) in   let f8  = ff_pick(f7, 8, k8) in
  let f9  = ff_pick(f8, 9, k9) in  let f10 = ff_pick(f9, 10, k10) in let f11 = ff_pick(f10, 11, k11) in let f12 = ff_pick(f11, 12, k12) in
  let f13 = ff_pick(f12, 13, k13) in let f14 = ff_pick(f13, 14, k14) in let f15 = ff_pick(f14, 15, k15) in let f16 = ff_pick(f15, 16, k16) in
  let f17 = ff_pick(f16, 17, k17) in let f18 = ff_pick(f17, 18, k18) in let f19 = ff_pick(f18, 19, k19) in let f20 = ff_pick(f19, 20, k20) in
  let f21 = ff_pick(f20, 21, k21) in let f22 = ff_pick(f21, 22, k22) in let f23 = ff_pick(f22, 23, k23) in let f24 = ff_pick(f23, 24, k24) in
  let f25 = ff_pick(f24, 25, k25) in let f26 = ff_pick(f25, 26, k26) in let f27 = ff_pick(f26, 27, k27) in let f28 = ff_pick(f27, 28, k28) in
  let f29 = ff_pick(f28, 29, k29) in let f30 = ff_pick(f29, 30, k30) in let f31 = ff_pick(f30, 31, k31) in let f32 = ff_pick(f31, 32, k32) in

  let ok = (passed == 32 && f32 == 0) ? 1 : 0 in

  let v1 = w(w(w(w(w(w(w(w(s, 7872, k1), 7873, k2), 7874, k3), 7875, k4), 7876, k5), 7877, k6), 7878, k7), 7879, k8) in
  let v2 = w(w(w(w(w(w(w(w(v1, 7880, k9), 7881, k10), 7882, k11), 7883, k12), 7884, k13), 7885, k14), 7886, k15), 7887, k16) in
  let v3 = w(w(w(w(w(w(w(w(v2, 7888, k17), 7889, k18), 7890, k19), 7891, k20), 7892, k21), 7893, k22), 7894, k23), 7895, k24) in
  let v4 = w(w(w(w(w(w(w(w(v3, 7896, k25), 7897, k26), 7898, k27), 7899, k28), 7900, k29), 7901, k30), 7902, k31), 7903, k32) in

  let p = write_plan(v4) in
  let q1 = w(w(w(w(w(w(p, 7936, ok), 7937, passed), 7938, 32), 7939, f32), 7940, g1), 7941, g2) in
  w(w(w(w(w(w(q1, 7942, g3), 7943, g4), 7944, g5), 7945, g6), 7946, 1095717460), 7947, 1);

fn main(s:ints) -> ints =
  let ready = (ints_get(s, 0, 0) == 0) ? seed_baseline(s) : s in
  run_checks(ready);
