// Standalone Pure-GS Zero-Libc pg-boss Job Queue State Machine & SQL Frame Gate
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly linear (single-use) to avoid
// AST duplication bloat under gs_driver_p3.elf.
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result
//
// Job record slot s[0..11]:
//   s[0]  = state (1=CREATED, 2=RETRY, 3=ACTIVE, 4=COMPLETED, 5=EXPIRED, 6=CANCELLED, 7=FAILED)
//   s[1]  = retry_count
//   s[2]  = retry_limit
//   s[3]  = lease_token_lo
//   s[4]  = lease_token_hi
//   s[5]  = created_at_s
//   s[6]  = started_at_s
//   s[7]  = expire_at_s
//   s[8]  = retry_delay_base_s
//   s[9]  = retry_delay_max_s
//   s[10] = start_after_s
//   s[11] = last_err
//
// Result slot s[256..260]:
//   s[256] = ok (1=OK, 0=FAIL-CLOSED)
//   s[257] = err_code
//   s[258] = out_val
//   s[259] = sql_len
//   s[260] = sql_param_count
//
// SQL output buffer: s[1024..1535] (static parameterized templates only, zero payload interpolation)
// Gate summary s[7936..7943]:
//   s[7936] = ok (1 = ALL PASS, 0 = FAIL)
//   s[7937] = checks_passed
//   s[7938] = checks_total (24)
//   s[7939] = first_fail_id (0 = none)
//   s[7940] = fsm_checks_ok (1/0)
//   s[7941] = lease_backoff_checks_ok (1/0)
//   s[7942] = sql_frame_checks_ok (1/0)
//   s[7943] = neg_failclosed_ok (1/0)

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(s, 7938, tot), 7937, pas), 7939, nff);

fn pgb_res(s:ints, ok:int, err:int, val:int) -> ints =
  w(w(w(w(s, 11, err), 256, ok), 257, err), 258, val);

fn pgb_sql_res(s:ints, ok:int, err:int, len:int, params:int) -> ints =
  w(w(w(w(s, 256, ok), 257, err), 259, len), 260, params);

// Safe i32 addition guard: returns 1 if a + b fits in [0, 2147483647]
fn pgb_add_ok(a:int, b:int) -> int =
  (a >= 0 && b > 0 && a <= 2147483647 - b) ? 1 : 0;

// Constant-style lease ownership verification (rejects zero token)
fn pgb_token_valid(lo:int, hi:int) -> int =
  ((lo | hi) != 0) ? 1 : 0;

fn pgb_token_eq(lo_a:int, hi_a:int, lo_b:int, hi_b:int) -> int =
  (pgb_token_valid(lo_a, hi_a) == 1 && (((lo_a ^ lo_b) | (hi_a ^ hi_b)) == 0)) ? 1 : 0;

// Overflow-safe bounded exponential backoff in i32
fn pgb_bo_step(cur:int, i:int, cap:int) -> int =
  (cur >= cap || cur > 1073741823 || cur > (cap / 2)) ? cap : (cur * 2);

fn pgb_calc_backoff(base_s:int, max_s:int, attempt:int) -> int =
  (max_s <= 0) ? 0 :
  ((base_s <= 0) ? 0 :
  ((base_s >= max_s) ? max_s :
  ((attempt <= 0) ? base_s :
    iterate(pgb_bo_step, (attempt > 31) ? 31 : attempt, base_s, max_s))));

// Events:
//   1 = EV_FETCH      (created|retry -> active)
//   2 = EV_COMPLETE   (active -> completed)
//   3 = EV_FAIL       (active -> retry if retry_count < retry_limit else failed)
//   4 = EV_EXPIRE     (created|active -> expired when now >= expire_at)
//   5 = EV_CANCEL     (active -> cancelled)
//   6 = EV_HEARTBEAT  (active -> active, extend lease)
// Errors:
//   0 = OK
//   1 = BAD_STATE
//   2 = BAD_TRANSITION
//   3 = BAD_TOKEN
//   4 = EXPIRED_LEASE
//   5 = CLOCK_REGRESSION
//   6 = BAD_PARAMS
//   7 = OVERFLOW_GUARD
//   8 = BAD_CMD

fn pgb_ev_fetch(s:ints, now:int, lease_dur:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let ca = ints_get(s, 5, 0) in
  let sa = ints_get(s, 10, 0) in
  (st != 1 && st != 2) ? pgb_res(s, 0, 2, st) :
  ((pgb_token_valid(tok_lo, tok_hi) == 0) ? pgb_res(s, 0, 3, st) :
  ((now < ca) ? pgb_res(s, 0, 5, st) :
  ((now < sa) ? pgb_res(s, 0, 6, sa) :
  ((pgb_add_ok(now, lease_dur) == 0) ? pgb_res(s, 0, 7, lease_dur) :
    pgb_res(w(w(w(w(w(s, 0, 3), 3, tok_lo), 4, tok_hi), 6, now), 7, now + lease_dur), 1, 0, 3)))));

fn pgb_ev_complete(s:ints, now:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let lo = ints_get(s, 3, 0) in
  let hi = ints_get(s, 4, 0) in
  let started = ints_get(s, 6, 0) in
  let exp = ints_get(s, 7, 0) in
  (st != 3) ? pgb_res(s, 0, 2, st) :
  ((pgb_token_eq(lo, hi, tok_lo, tok_hi) == 0) ? pgb_res(s, 0, 3, st) :
  ((now < started) ? pgb_res(s, 0, 5, st) :
  ((now >= exp) ? pgb_res(s, 0, 4, exp) :
    pgb_res(w(s, 0, 4), 1, 0, 4))));

fn pgb_ev_fail_retry(s:ints, now:int, rc:int, base_s:int, max_s:int) -> ints =
  let bo = pgb_calc_backoff(base_s, max_s, rc) in
  (pgb_add_ok(now, bo) == 0 && bo > 0) ? pgb_res(s, 0, 7, bo) :
    pgb_res(w(w(w(w(w(s, 0, 2), 1, rc + 1), 3, 0), 4, 0), 10, now + bo), 1, 0, bo);

fn pgb_ev_fail(s:ints, now:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let rc = ints_get(s, 1, 0) in
  let rl = ints_get(s, 2, 0) in
  let lo = ints_get(s, 3, 0) in
  let hi = ints_get(s, 4, 0) in
  let started = ints_get(s, 6, 0) in
  let exp = ints_get(s, 7, 0) in
  let base_s = ints_get(s, 8, 0) in
  let max_s = ints_get(s, 9, 0) in
  (st != 3) ? pgb_res(s, 0, 2, st) :
  ((pgb_token_eq(lo, hi, tok_lo, tok_hi) == 0) ? pgb_res(s, 0, 3, st) :
  ((now < started) ? pgb_res(s, 0, 5, st) :
  ((now >= exp) ? pgb_res(s, 0, 4, exp) :
  ((rc < rl) ? pgb_ev_fail_retry(s, now, rc, base_s, max_s) :
    pgb_res(w(w(w(s, 0, 7), 3, 0), 4, 0), 1, 0, 7)))));

fn pgb_ev_expire(s:ints, now:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let ca = ints_get(s, 5, 0) in
  let exp = ints_get(s, 7, 0) in
  (st != 1 && st != 3) ? pgb_res(s, 0, 2, st) :
  ((now < ca) ? pgb_res(s, 0, 5, st) :
  ((now < exp) ? pgb_res(s, 0, 6, exp) :
    pgb_res(w(w(w(s, 0, 5), 3, 0), 4, 0), 1, 0, 5)));

fn pgb_ev_cancel(s:ints, now:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let lo = ints_get(s, 3, 0) in
  let hi = ints_get(s, 4, 0) in
  let started = ints_get(s, 6, 0) in
  (st != 3) ? pgb_res(s, 0, 2, st) :
  ((pgb_token_eq(lo, hi, tok_lo, tok_hi) == 0) ? pgb_res(s, 0, 3, st) :
  ((now < started) ? pgb_res(s, 0, 5, st) :
    pgb_res(w(w(w(s, 0, 6), 3, 0), 4, 0), 1, 0, 6)));

fn pgb_ev_heartbeat(s:ints, now:int, lease_dur:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let lo = ints_get(s, 3, 0) in
  let hi = ints_get(s, 4, 0) in
  let started = ints_get(s, 6, 0) in
  let exp = ints_get(s, 7, 0) in
  (st != 3) ? pgb_res(s, 0, 2, st) :
  ((pgb_token_eq(lo, hi, tok_lo, tok_hi) == 0) ? pgb_res(s, 0, 3, st) :
  ((now < started) ? pgb_res(s, 0, 5, st) :
  ((now >= exp) ? pgb_res(s, 0, 4, exp) :
  ((pgb_add_ok(now, lease_dur) == 0) ? pgb_res(s, 0, 7, lease_dur) :
    pgb_res(w(s, 7, now + lease_dur), 1, 0, now + lease_dur)))));

// ---- Parameterized SQL Command Frame Builders (zero payload interpolation) ----
// Commands: 1=FETCH, 2=COMPLETE, 3=FAIL, 4=HEARTBEAT, 5=EXPIRE

fn pgb_zero_step(s:ints, i:int, off:int) -> ints =
  ints_set(s, off + i, 0);

fn pgb_zero_range(s:ints, off:int, n:int) -> ints =
  n <= 0 ? s : iterate(pgb_zero_step, n, s, off);

fn pgb_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : ((ints_get(s, a + i, -1) == ints_get(s, b + i, -2)) ? 1 : 0);

fn pgb_bytes_eq(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : iterate(pgb_eq_step, n, 1, s, a, b);

// Static template 1: FETCH (len=49, params=4)
// "SELECT id,data FROM pgb_fetch($1,$2,$3,$4) LIMIT1" -> clean exact template:
// "SELECT * FROM pgboss.fetch($1,$2,$3,$4);" (len=40, params=4)
fn pgb_emit_fetch(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(s,
    o+0, 83),  o+1, 69),  o+2, 76),  o+3, 69),  o+4, 67),  o+5, 84),  o+6, 32),  o+7, 42),  o+8, 32),  o+9, 70),
    o+10, 82), o+11, 79), o+12, 77), o+13, 32), o+14, 112),o+15, 103),o+16, 98), o+17, 111),o+18, 115),o+19, 115),
    o+20, 46), o+21, 102),o+22, 101),o+23, 116),o+24, 99), o+25, 104),o+26, 40), o+27, 36), o+28, 49), o+29, 44),
    o+30, 36), o+31, 50), o+32, 44), o+33, 36), o+34, 51), o+35, 44), o+36, 36), o+37, 52), o+38, 41), o+39, 59);

// Static template 2: COMPLETE (len=40, params=3)
// "SELECT pgboss.complete($1,$2,$3);" -> len=33, params=3
fn pgb_emit_complete(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(s,
    o+0, 83),  o+1, 69),  o+2, 76),  o+3, 69),  o+4, 67),  o+5, 84),  o+6, 32),  o+7, 112), o+8, 103), o+9, 98),
    o+10, 111),o+11, 115),o+12, 115),o+13, 46), o+14, 99), o+15, 111),o+16, 109),o+17, 112),o+18, 108),o+19, 101),
    o+20, 116),o+21, 101),o+22, 40), o+23, 36), o+24, 49), o+25, 44), o+26, 36), o+27, 50), o+28, 44), o+29, 36),
    o+30, 51), o+31, 41), o+32, 59);

// Static template 3: FAIL (len=35, params=5)
// "SELECT pgboss.fail($1,$2,$3,$4,$5);"
fn pgb_emit_fail(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(s,
    o+0, 83),  o+1, 69),  o+2, 76),  o+3, 69),  o+4, 67),  o+5, 84),  o+6, 32),  o+7, 112), o+8, 103), o+9, 98),
    o+10, 111),o+11, 115),o+12, 115),o+13, 46), o+14, 102),o+15, 97), o+16, 105),o+17, 108),o+18, 40), o+19, 36),
    o+20, 49), o+21, 44), o+22, 36), o+23, 50), o+24, 44), o+25, 36), o+26, 51), o+27, 44), o+28, 36), o+29, 52),
    o+30, 44), o+31, 36), o+32, 53), o+33, 41), o+34, 59);

// Static template 4: HEARTBEAT (len=37, params=4)
// "SELECT pgboss.heartbeat($1,$2,$3,$4);"
fn pgb_emit_heartbeat(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(s,
    o+0, 83),  o+1, 69),  o+2, 76),  o+3, 69),  o+4, 67),  o+5, 84),  o+6, 32),  o+7, 112), o+8, 103), o+9, 98),
    o+10, 111),o+11, 115),o+12, 115),o+13, 46), o+14, 104),o+15, 101),o+16, 97), o+17, 114),o+18, 116),o+19, 98),
    o+20, 101),o+21, 97), o+22, 116),o+23, 40), o+24, 36), o+25, 49), o+26, 44), o+27, 36), o+28, 50), o+29, 44),
    o+30, 36), o+31, 51), o+32, 44), o+33, 36), o+34, 52), o+35, 41), o+36, 59);

// Static template 5: EXPIRE (len=28, params=2)
// "SELECT pgboss.expire($1,$2);"
fn pgb_emit_expire(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(s,
    o+0, 83),  o+1, 69),  o+2, 76),  o+3, 69),  o+4, 67),  o+5, 84),  o+6, 32),  o+7, 112), o+8, 103), o+9, 98),
    o+10, 111),o+11, 115),o+12, 115),o+13, 46), o+14, 101),o+15, 120),o+16, 112),o+17, 105),o+18, 114),o+19, 101),
    o+20, 40), o+21, 36), o+22, 49), o+23, 44), o+24, 36), o+25, 50), o+26, 41), o+27, 59);

fn pgb_sql_select(s:ints, cmd_id:int, out_off:int, max_len:int) -> ints =
  (cmd_id == 1) ? ((max_len < 40) ? pgb_sql_res(s, 0, 6, 0, 0) : pgb_sql_res(pgb_emit_fetch(s, out_off), 1, 0, 40, 4)) :
  ((cmd_id == 2) ? ((max_len < 33) ? pgb_sql_res(s, 0, 6, 0, 0) : pgb_sql_res(pgb_emit_complete(s, out_off), 1, 0, 33, 3)) :
  ((cmd_id == 3) ? ((max_len < 35) ? pgb_sql_res(s, 0, 6, 0, 0) : pgb_sql_res(pgb_emit_fail(s, out_off), 1, 0, 35, 5)) :
  ((cmd_id == 4) ? ((max_len < 37) ? pgb_sql_res(s, 0, 6, 0, 0) : pgb_sql_res(pgb_emit_heartbeat(s, out_off), 1, 0, 37, 4)) :
  ((cmd_id == 5) ? ((max_len < 28) ? pgb_sql_res(s, 0, 6, 0, 0) : pgb_sql_res(pgb_emit_expire(s, out_off), 1, 0, 28, 2)) :
    pgb_sql_res(s, 0, 8, 0, 0)))));

// ---- Test Helpers ----
fn g_init_job(s:ints, st:int, rc:int, rl:int, ca:int, sa:int, exp:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    0, st), 1, rc), 2, rl), 3, 0), 4, 0),
    5, ca), 6, 0), 7, exp), 8, 5), 9, 300), 10, sa);

// Tests 1-7: Positive FSM lifecycle
fn g_chk1(s:ints) -> ints =
  g_rec(s, 1, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 3 && ints_get(s, 7, 0) == 160) ? 1 : 0);
fn g_chk2(s:ints) -> ints =
  g_rec(s, 2, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 4) ? 1 : 0);
fn g_chk3(s:ints) -> ints =
  g_rec(s, 3, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 2 && ints_get(s, 1, 0) == 1 && ints_get(s, 10, 0) == 125) ? 1 : 0);
fn g_chk4(s:ints) -> ints =
  g_rec(s, 4, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 3 && ints_get(s, 3, 0) == 99) ? 1 : 0);
fn g_chk5(s:ints) -> ints =
  g_rec(s, 5, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 7 && ints_get(s, 3, 0) == 0) ? 1 : 0);
fn g_chk6(s:ints) -> ints =
  g_rec(s, 6, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 5) ? 1 : 0);
fn g_chk7(s:ints) -> ints =
  g_rec(s, 7, (ints_get(s, 256, 0) == 1 && ints_get(s, 0, 0) == 6 && ints_get(s, 3, 0) == 0) ? 1 : 0);

fn g_mark(s:ints, slot:int, exp:int) -> ints = w(s, slot, (ints_get(s, 7937, 0) == exp) ? 1 : 0);

fn g_tests_1_7(s:ints) -> ints =
  let r1 = g_chk1(pgb_ev_fetch(g_init_job(s, 1, 0, 3, 100, 100, 200), 100, 60, 11, 22)) in
  let r2 = g_chk2(pgb_ev_complete(r1, 120, 11, 22)) in
  let r3 = g_chk3(pgb_ev_fail(pgb_ev_fetch(g_init_job(r2, 1, 0, 3, 100, 100, 200), 100, 60, 11, 22), 120, 11, 22)) in
  let r4 = g_chk4(pgb_ev_fetch(r3, 125, 60, 99, 88)) in
  let r5 = g_chk5(pgb_ev_fail(pgb_ev_fetch(g_init_job(r4, 1, 3, 3, 100, 100, 200), 100, 60, 55, 66), 120, 55, 66)) in
  let r6 = g_chk6(pgb_ev_expire(g_init_job(r5, 1, 0, 3, 100, 100, 150), 150)) in
  let r7 = g_chk7(pgb_ev_cancel(pgb_ev_fetch(g_init_job(r6, 1, 0, 3, 100, 100, 200), 100, 60, 7, 8), 110, 7, 8)) in
  g_mark(r7, 7940, 7);

// Tests 8-14: Lease, monotonic expiry & overflow-safe exponential backoff
fn g_chk8(s:ints) -> ints =
  g_rec(s, 8, (ints_get(s, 256, 0) == 1 && ints_get(s, 7, 0) == 220) ? 1 : 0);
fn g_chk9(s:ints) -> ints =
  g_rec(s, 9, (pgb_calc_backoff(5, 300, 0) == 5 && pgb_calc_backoff(5, 300, 1) == 10 &&
               pgb_calc_backoff(5, 300, 2) == 20 && pgb_calc_backoff(5, 300, 3) == 40) ? 1 : 0);
fn g_chk10(s:ints) -> ints =
  g_rec(s, 10, (pgb_calc_backoff(5, 300, 10) == 300 && pgb_calc_backoff(5, 300, 31) == 300) ? 1 : 0);
fn g_chk11(s:ints) -> ints =
  g_rec(s, 11, (pgb_calc_backoff(1073741824, 2147483647, 30) == 2147483647 &&
                pgb_calc_backoff(100, 300, 100) == 300) ? 1 : 0);
fn g_chk12(s:ints) -> ints =
  g_rec(s, 12, (pgb_token_eq(12345, 67890, 12345, 67890) == 1 &&
                pgb_token_eq(0, 0, 0, 0) == 0 &&
                pgb_token_eq(12345, 67890, 12345, 67891) == 0) ? 1 : 0);
fn g_chk13(s:ints) -> ints =
  g_rec(s, 13, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 7) ? 1 : 0);
fn g_chk14(s:ints) -> ints =
  g_rec(s, 14, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 4) ? 1 : 0);

fn g_tests_8_14(s:ints) -> ints =
  let r8  = g_chk8(pgb_ev_heartbeat(pgb_ev_fetch(g_init_job(s, 1, 0, 3, 100, 100, 200), 100, 60, 42, 43), 130, 90, 42, 43)) in
  let r9  = g_chk9(r8) in
  let r10 = g_chk10(r9) in
  let r11 = g_chk11(r10) in
  let r12 = g_chk12(r11) in
  let r13 = g_chk13(pgb_ev_fetch(g_init_job(r12, 1, 0, 3, 100, 100, 200), 2147483640, 100, 1, 1)) in
  let r14 = g_chk14(pgb_ev_heartbeat(pgb_ev_fetch(g_init_job(r13, 1, 0, 3, 100, 100, 200), 100, 60, 42, 43), 160, 60, 42, 43)) in
  g_mark(r14, 7941, 14);

// Tests 15-19: Negative fail-closed transitions & guards
fn g_chk15(s:ints) -> ints =
  g_rec(s, 15, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 2) ? 1 : 0);
fn g_chk16(s:ints) -> ints =
  g_rec(s, 16, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 2) ? 1 : 0);
fn g_chk17(s:ints) -> ints =
  g_rec(s, 17, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 2) ? 1 : 0);
fn g_chk18(s:ints) -> ints =
  g_rec(s, 18, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 3) ? 1 : 0);
fn g_chk19(s:ints) -> ints =
  g_rec(s, 19, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 5) ? 1 : 0);

fn g_tests_15_19(s:ints) -> ints =
  let r15 = g_chk15(pgb_ev_fetch(g_init_job(s, 4, 0, 3, 100, 100, 200), 120, 60, 1, 2)) in
  let r16 = g_chk16(pgb_ev_fetch(g_init_job(r15, 7, 3, 3, 100, 100, 200), 120, 60, 1, 2)) in
  let r17 = g_chk17(pgb_ev_complete(g_init_job(r16, 1, 0, 3, 100, 100, 200), 120, 1, 2)) in
  let r18 = g_chk18(pgb_ev_complete(pgb_ev_fetch(g_init_job(r17, 1, 0, 3, 100, 100, 200), 100, 60, 11, 22), 120, 11, 99)) in
  let r19 = g_chk19(pgb_ev_complete(pgb_ev_fetch(g_init_job(r18, 1, 0, 3, 100, 100, 200), 100, 60, 11, 22), 99, 11, 22)) in
  g_mark(r19, 7943, 19);

// Tests 20-24: Parameterized SQL command frame selector & zero-interpolation proof
fn g_chk20(s:ints) -> ints =
  g_rec(s, 20, (ints_get(s, 256, 0) == 1 && ints_get(s, 259, 0) == 40 && ints_get(s, 260, 0) == 4 &&
                ints_get(s, 1024, 0) == 83 && ints_get(s, 1063, 0) == 59) ? 1 : 0);
fn g_chk21(s:ints) -> ints =
  g_rec(s, 21, (ints_get(s, 256, 0) == 1 && ints_get(s, 259, 0) == 33 && ints_get(s, 260, 0) == 3 &&
                ints_get(s, 1024, 0) == 83 && ints_get(s, 1056, 0) == 59) ? 1 : 0);
fn g_chk22_a(s:ints) -> ints =
  w(s, 7200, (ints_get(s, 256, 0) == 1 && ints_get(s, 259, 0) == 35 && ints_get(s, 260, 0) == 5) ? 1 : 0);
fn g_chk22_b(s:ints) -> ints =
  w(s, 7201, (ints_get(s, 256, 0) == 1 && ints_get(s, 259, 0) == 37 && ints_get(s, 260, 0) == 4) ? 1 : 0);
fn g_chk22_c(s:ints) -> ints =
  g_rec(s, 22, (ints_get(s, 7200, 0) & ints_get(s, 7201, 0) &
                ((ints_get(s, 256, 0) == 1 && ints_get(s, 259, 0) == 28 && ints_get(s, 260, 0) == 2) ? 1 : 0)));

// Write adversarial payload "'; DROP TABLE;" at s[2048..2061], verify COMPLETE frame byte-identical to clean ref at s[2176..2208]
fn g_write_dirty_payload(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2048, 39), 2049, 59), 2050, 32), 2051, 68), 2052, 82), 2053, 79), 2054, 80),
    2055, 32), 2056, 84), 2057, 65), 2058, 66), 2059, 76), 2060, 69), 2061, 59);

fn g_chk23(s:ints) -> ints =
  g_rec(s, 23, (ints_get(s, 256, 0) == 1 && ints_get(s, 259, 0) == 33 &&
                pgb_bytes_eq(s, 1024, 2176, 33) == 1) ? 1 : 0);

fn g_chk24_a(s:ints) -> ints =
  w(s, 7202, (ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 8 && ints_get(s, 259, 0) == 0) ? 1 : 0);
fn g_chk24_b(s:ints) -> ints =
  g_rec(s, 24, (ints_get(s, 7202, 0) &
                ((ints_get(s, 256, 0) == 0 && ints_get(s, 257, 0) == 6 && ints_get(s, 259, 0) == 0) ? 1 : 0)));

fn g_tests_20_24(s:ints) -> ints =
  let r20  = g_chk20(pgb_sql_select(pgb_zero_range(s, 1024, 64), 1, 1024, 256)) in
  let r21  = g_chk21(pgb_sql_select(pgb_zero_range(r20, 1024, 64), 2, 1024, 256)) in
  let r22a = g_chk22_a(pgb_sql_select(r21, 3, 1024, 256)) in
  let r22b = g_chk22_b(pgb_sql_select(r22a, 4, 1024, 256)) in
  let r22c = g_chk22_c(pgb_sql_select(r22b, 5, 1024, 256)) in
  let r23a = pgb_sql_select(g_write_dirty_payload(pgb_emit_complete(r22c, 2176)), 2, 1024, 256) in
  let r23  = g_chk23(r23a) in
  let r24a = g_chk24_a(pgb_sql_select(r23, 99, 1024, 256)) in
  let r24  = g_chk24_b(pgb_sql_select(r24a, 1, 1024, 16)) in
  g_mark(r24, 7942, 24);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let ok     = (passed == total && total == 24) ? 1 : 0 in
  w(s, 7936, ok);

fn main(s:ints) -> ints =
  g_finish(g_tests_20_24(g_tests_15_19(g_tests_8_14(g_tests_1_7(
    w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0))))));
