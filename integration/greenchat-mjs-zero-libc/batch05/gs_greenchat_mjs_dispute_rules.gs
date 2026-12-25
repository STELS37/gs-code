// Pure-GS W1 multi-mode CLI: batch05/gs_greenchat_mjs_dispute_rules.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch05/gs_greenchat_mjs_dispute_rules.c
// Modes:
//   --selftest             -> exit 0 if 4/4 checks pass (else 1)
//   --evaluate <20 ints>   -> exit 0..5 outcome (255=-1, 254=-2, 253=-3, 252=-4)
//   invalid argc/mode      -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_eval_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 118) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 108) == 1 &&
  eq_b(ai, 6, 117) == 1 && eq_b(ai, 7, 97) == 1 && eq_b(ai, 8, 116) == 1 &&
  eq_b(ai, 9, 101) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn parse_i64_5(ai:int) -> int =
  let neg = cli_argv_byte(ai, 0) == 45 ? 1 : 0 in
  let c0 = cli_argv_byte(ai, neg) in
  let c1 = cli_argv_byte(ai, neg + 1) in
  let c2 = cli_argv_byte(ai, neg + 2) in
  let c3 = cli_argv_byte(ai, neg + 3) in
  let c4 = cli_argv_byte(ai, neg + 4) in
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  let v1 = c1 == 0 ? v0 : (v0 * 10 + (c1 - 48)) in
  let v2 = (c1 == 0 || c2 == 0) ? v1 : (v1 * 10 + (c2 - 48)) in
  let v3 = (c1 == 0 || c2 == 0 || c3 == 0) ? v2 : (v2 * 10 + (c3 - 48)) in
  let v4 = (c1 == 0 || c2 == 0 || c3 == 0 || c4 == 0) ? v3 : (v3 * 10 + (c4 - 48)) in
  neg == 1 ? (0 - v4) : v4;

fn auth_src(s:int) -> int = (s == 1 || s == 2) ? 1 : 0;
fn tri(v:int) -> int = (v == -1 || v == 0 || v == 1) ? 1 : 0;

fn valid_ev(amt:int, hev:int, src:int, st:int, evexp:int, obs:int,
            rec:int, snd:int, win:int, evat:int) -> int =
  hev == 0 ? 1 :
  (hev == 1 && src >= 0 && src <= 4 && st >= 0 && st <= 3 &&
   evexp > 0 && evexp == amt && (obs == -1 || obs >= 0) &&
   tri(rec) == 1 && tri(snd) == 1 && tri(win) == 1 && evat >= 0) ? 1 : 0;

fn core_ok(cid:int, eid:int, bid:int, sid:int, amt:int, dl:int,
           mp:int, sc:int, mc:int, now:int) -> int =
  (cid > 0 && eid > 0 && bid > 0 && sid > 0 && bid != sid &&
   amt > 0 && dl >= 0 && mp >= -1 && sc >= -1 && mc >= -1 && now >= 0) ? 1 : 0;

fn outcome_code(ev_ok:int, c_ok:int, ow:int, mc:int, sc:int, mp:int,
                dl:int, now:int, hev:int, evat:int, auth_sig:int,
                full_set:int) -> int =
  c_ok == 0 ? 255 :
  ev_ok == 0 ? 253 :
  (ow < 60 || ow > 86400) ? 252 :
  (mc >= 0 && sc >= 0) ? 254 :
  ((mp >= 0 && mp > now) || (sc >= 0 && sc > now) || (mc >= 0 && mc > now)) ? 255 :
  (hev == 1 && evat > now) ? 253 :
  mc >= 0 ? 1 :
  sc >= 0 ? 2 :
  (mp == -1 && now >= dl && auth_sig == 0) ? 3 :
  full_set;

fn run_selftest(x:int) -> int =
  let c1 = outcome_code(1, 1, 3600, -1, -1, 500, 1000, 1200, 1, 900, 1, 4) == 4 ? 1 : 0 in
  let c2 = outcome_code(1, 1, 3600, -1, -1, 500, 1000, 1200, 1, 900, 0, 0) == 0 ? 1 : 0 in
  let c3 = outcome_code(1, 1, 3600, 700, 600, 500, 1000, 1200, 1, 900, 1, 4) == 254 ? 1 : 0 in
  let c4 = outcome_code(1, 1, 3600, -1, -1, -1, 1000, 1200, 0, 900, 0, 0) == 3 ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 22 ? is_eval_flag(1) : 0 in
  let cid = ef == 1 ? parse_i64_5(2) : 0 in
  let eid = ef == 1 ? parse_i64_5(3) : 0 in
  let bid = ef == 1 ? parse_i64_5(4) : 0 in
  let sid = ef == 1 ? parse_i64_5(5) : 0 in
  let amt = ef == 1 ? parse_i64_5(6) : 0 in
  let dl = ef == 1 ? parse_i64_5(7) : 0 in
  let mp = ef == 1 ? parse_i64_5(8) : 0 in
  let sc = ef == 1 ? parse_i64_5(9) : 0 in
  let mc = ef == 1 ? parse_i64_5(10) : 0 in
  let now = ef == 1 ? parse_i64_5(11) : 0 in
  let ow = ef == 1 ? parse_i64_5(12) : 0 in
  let hev = ef == 1 ? parse_i64_5(13) : 0 in
  let src = ef == 1 ? parse_i64_5(14) : 0 in
  let dst = ef == 1 ? parse_i64_5(15) : 0 in
  let evexp = ef == 1 ? parse_i64_5(16) : 0 in
  let obs = ef == 1 ? parse_i64_5(17) : 0 in
  let rec = ef == 1 ? parse_i64_5(18) : 0 in
  let snd = ef == 1 ? parse_i64_5(19) : 0 in
  let win = ef == 1 ? parse_i64_5(20) : 0 in
  let evat = ef == 1 ? parse_i64_5(21) : 0 in
  let ev_ok = ef == 1 ? valid_ev(amt, hev, src, dst, evexp, obs, rec, snd, win, evat) : 0 in
  let c_ok = ef == 1 ? core_ok(cid, eid, bid, sid, amt, dl, mp, sc, mc, now) : 0 in
  let auth = (hev == 1 && auth_src(src) == 1 && (dst == 0 || dst == 1)) ? 1 : 0 in
  let fs = (hev == 1 && auth_src(src) == 1 && obs == amt && rec == 1 && snd == 1 && win == 1) ? (dst == 0 ? 4 : (dst == 1 ? 5 : 0)) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (ef == 1 ? outcome_code(ev_ok, c_ok, ow, mc, sc, mp, dl, now, hev, evat, auth, fs) : 2)));
