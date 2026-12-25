// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch15/gs_greenchat_mjs_gusd_risk.gs
// Real cli_argc/cli_argv_byte/sys_write_i64/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest         -> prints SELFTEST_OK=5/5\n, exit 0 (else 1)
//   --eval <12 ints>   -> prints healthy reason headroom avail_headroom cov_bp p_fresh p_depeg b_fresh b_depeg div_bp\n, exit 0
//   invalid argc/mode  -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn iabs(v:int) -> int = v < 0 ? 0 - v : v;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_eval_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 118) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 108) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn parse_u14(ai:int, o:int) -> int =
  let c0 = cli_argv_byte(ai, o) in let c1 = cli_argv_byte(ai, o + 1) in
  let c2 = cli_argv_byte(ai, o + 2) in let c3 = cli_argv_byte(ai, o + 3) in
  let c4 = cli_argv_byte(ai, o + 4) in let c5 = cli_argv_byte(ai, o + 5) in
  let c6 = cli_argv_byte(ai, o + 6) in let c7 = cli_argv_byte(ai, o + 7) in
  let c8 = cli_argv_byte(ai, o + 8) in let c9 = cli_argv_byte(ai, o + 9) in
  let c10 = cli_argv_byte(ai, o + 10) in let c11 = cli_argv_byte(ai, o + 11) in
  let c12 = cli_argv_byte(ai, o + 12) in let c13 = cli_argv_byte(ai, o + 13) in
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? 0 : let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? 0 : let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? 0 : let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? 0 : let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? 0 : let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? 0 : let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? 0 : let v7 = v6 * 10 + (c7 - 48) in
  c8 == 0 ? v7 : (is_dig(c8) == 0 ? 0 : let v8 = v7 * 10 + (c8 - 48) in
  c9 == 0 ? v8 : (is_dig(c9) == 0 ? 0 : let v9 = v8 * 10 + (c9 - 48) in
  c10 == 0 ? v9 : (is_dig(c10) == 0 ? 0 : let v10 = v9 * 10 + (c10 - 48) in
  c11 == 0 ? v10 : (is_dig(c11) == 0 ? 0 : let v11 = v10 * 10 + (c11 - 48) in
  c12 == 0 ? v11 : (is_dig(c12) == 0 ? 0 : let v12 = v11 * 10 + (c12 - 48) in
  c13 == 0 ? v12 : v12 * 10 + (c13 - 48)))))))))))));

fn parse_i14(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - parse_u14(ai, 1)) : parse_u14(ai, 0);

// reason: 0=ok 1=ledger_invariant 2=reserve_shortfall 3=reserve_liquidity_shortfall
//         4=oracle_stale 5=oracle_divergence 6=stable_depeg 7=treasury_limit
fn risk_reason(circ:int, res:int, avail:int, p_fresh:int, b_fresh:int,
               has_div:int, div_bp:int, max_div:int,
               p_ok:int, p_dep:int, b_ok:int, b_dep:int, max_dep:int,
               outflow:int, avail_hr:int) -> int =
  (circ < 0 || res < 0) ? 1 :
  res < circ ? 2 :
  avail < circ ? 3 :
  (p_fresh == 0 || b_fresh == 0) ? 4 :
  (has_div == 0 || div_bp > max_div) ? 5 :
  (p_ok == 0 || p_dep > max_dep || b_ok == 0 || b_dep > max_dep) ? 6 :
  (outflow > 0 && avail_hr < outflow) ? 7 : 0;

fn mul10k_div(a:int, d:int) -> int = d <= 0 ? 0 : (a * 10000) / d;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 14 ? is_eval_flag(1) : 0 in
  let circ = ef == 1 ? parse_i14(2) : 0 in
  let res = ef == 1 ? parse_i14(3) : 0 in
  let avail_in = ef == 1 ? parse_i14(4) : 0 in
  let pp = ef == 1 ? parse_i14(5) : 0 in
  let pf_t = ef == 1 ? parse_i14(6) : 0 in
  let bp = ef == 1 ? parse_i14(7) : 0 in
  let bf_t = ef == 1 ? parse_i14(8) : 0 in
  let now = ef == 1 ? parse_i14(9) : 0 in
  let stale = ef == 1 ? parse_i14(10) : 0 in
  let max_dep = ef == 1 ? parse_i14(11) : 0 in
  let max_div = ef == 1 ? parse_i14(12) : 0 in
  let outf = ef == 1 ? parse_i14(13) : 0 in
  let avail = avail_in > 0 ? avail_in : 0 in
  let hr = (res > circ && circ >= 0 && res >= 0) ? res - circ : 0 in
  let ahr = (avail > circ && circ >= 0) ? avail - circ : 0 in
  let has_cov = (circ > 0 && res >= 0) ? 1 : 0 in
  let cov = has_cov == 1 ? mul10k_div(res, circ) : 0 in
  let pv = pp > 0 ? 1 : 0 in
  let bv = bp > 0 ? 1 : 0 in
  let p_age = (pv == 1 && now > pf_t) ? now - pf_t : 0 in
  let b_age = (bv == 1 && now > bf_t) ? now - bf_t : 0 in
  let p_fr = (pv == 1 && pf_t <= now + 60 && p_age <= stale) ? 1 : 0 in
  let b_fr = (bv == 1 && bf_t <= now + 60 && b_age <= stale) ? 1 : 0 in
  let p_dep = pv == 1 ? mul10k_div(iabs(pp - 1000000000), 1000000000) : 0 in
  let b_dep = bv == 1 ? mul10k_div(iabs(bp - 1000000000), 1000000000) : 0 in
  let hdiv = (pv == 1 && bv == 1) ? 1 : 0 in
  let div_bp = hdiv == 1 ? mul10k_div(iabs(pp - bp), 1000000000) : 0 in
  let rsn = ef == 1 ? risk_reason(circ, res, avail, p_fr, b_fr, hdiv, div_bp, max_div, pv, p_dep, bv, b_dep, max_dep, outf, ahr) : 0 in
  let healthy = rsn == 0 ? 1 : 0 in
  let st_ok = st == 1 ? (
    (risk_reason(1000, 1050, 1040, 1, 1, 1, 7, 75, 1, 5, 1, 2, 100, 0, 40) == 0 ? 1 : 0) +
    (risk_reason(-1, 100, 100, 1, 1, 1, 0, 75, 1, 0, 1, 0, 100, 0, 0) == 1 ? 1 : 0) +
    (risk_reason(1000, 1000, 1000, 1, 1, 1, 80, 75, 1, 40, 1, 40, 100, 0, 0) == 5 ? 1 : 0) +
    (risk_reason(1000, 1000, 1000, 1, 1, 1, 10, 75, 1, 110, 1, 100, 100, 0, 0) == 6 ? 1 : 0) +
    (risk_reason(1000, 1200, 1050, 1, 1, 1, 0, 75, 1, 0, 1, 0, 100, 51, 50) == 7 ? 1 : 0)
  ) : 0 in
  let wst = (st == 1 && st_ok == 5) ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 53) + sys_write_byte(1, 47) + sys_write_byte(1, 53) + sys_write_byte(1, 10) : 0 in
  let w0 = ef == 1 ? sys_write_i64(1, healthy) + sys_write_byte(1, 32) : 0 in
  let w1 = ef == 1 ? (
    rsn == 0 ? sys_write_byte(1, 111) + sys_write_byte(1, 107) :
    rsn == 1 ? sys_write_byte(1, 108) + sys_write_byte(1, 101) + sys_write_byte(1, 100) + sys_write_byte(1, 103) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 95) + sys_write_byte(1, 105) + sys_write_byte(1, 110) + sys_write_byte(1, 118) + sys_write_byte(1, 97) + sys_write_byte(1, 114) + sys_write_byte(1, 105) + sys_write_byte(1, 97) + sys_write_byte(1, 110) + sys_write_byte(1, 116) :
    rsn == 2 ? sys_write_byte(1, 114) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 118) + sys_write_byte(1, 101) + sys_write_byte(1, 95) + sys_write_byte(1, 115) + sys_write_byte(1, 104) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 116) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 108) :
    rsn == 3 ? sys_write_byte(1, 114) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 118) + sys_write_byte(1, 101) + sys_write_byte(1, 95) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 113) + sys_write_byte(1, 117) + sys_write_byte(1, 105) + sys_write_byte(1, 100) + sys_write_byte(1, 105) + sys_write_byte(1, 116) + sys_write_byte(1, 121) + sys_write_byte(1, 95) + sys_write_byte(1, 115) + sys_write_byte(1, 104) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 116) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 108) : 0
  ) : 0 in
  let w2 = ef == 1 ? (
    rsn == 4 ? sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 97) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 101) + sys_write_byte(1, 95) + sys_write_byte(1, 115) + sys_write_byte(1, 116) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 101) :
    rsn == 5 ? sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 97) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 101) + sys_write_byte(1, 95) + sys_write_byte(1, 100) + sys_write_byte(1, 105) + sys_write_byte(1, 118) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 103) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 99) + sys_write_byte(1, 101) :
    rsn == 6 ? sys_write_byte(1, 115) + sys_write_byte(1, 116) + sys_write_byte(1, 97) + sys_write_byte(1, 98) + sys_write_byte(1, 108) + sys_write_byte(1, 101) + sys_write_byte(1, 95) + sys_write_byte(1, 100) + sys_write_byte(1, 101) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 103) :
    rsn == 7 ? sys_write_byte(1, 116) + sys_write_byte(1, 114) + sys_write_byte(1, 101) + sys_write_byte(1, 97) + sys_write_byte(1, 115) + sys_write_byte(1, 117) + sys_write_byte(1, 114) + sys_write_byte(1, 121) + sys_write_byte(1, 95) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 109) + sys_write_byte(1, 105) + sys_write_byte(1, 116) : 0
  ) : 0 in
  let w3 = ef == 1 ? sys_write_byte(1, 32) + sys_write_i64(1, hr) + sys_write_byte(1, 32) + sys_write_i64(1, ahr) + sys_write_byte(1, 32) + (has_cov == 1 ? sys_write_i64(1, cov) : sys_write_byte(1, 110) + sys_write_byte(1, 117) + sys_write_byte(1, 108) + sys_write_byte(1, 108)) + sys_write_byte(1, 32) + sys_write_i64(1, p_fr) + sys_write_byte(1, 32) + (pv == 1 ? sys_write_i64(1, p_dep) : sys_write_byte(1, 110) + sys_write_byte(1, 117) + sys_write_byte(1, 108) + sys_write_byte(1, 108)) + sys_write_byte(1, 32) + sys_write_i64(1, b_fr) + sys_write_byte(1, 32) + (bv == 1 ? sys_write_i64(1, b_dep) : sys_write_byte(1, 110) + sys_write_byte(1, 117) + sys_write_byte(1, 108) + sys_write_byte(1, 108)) + sys_write_byte(1, 32) + (hdiv == 1 ? sys_write_i64(1, div_bp) : sys_write_byte(1, 110) + sys_write_byte(1, 117) + sys_write_byte(1, 108) + sys_write_byte(1, 108)) + sys_write_byte(1, 10) : 0 in
  let rc = ac < 2 ? 2 : (st == 1 ? (st_ok == 5 ? 0 : 1) : (ef == 1 ? 0 : 2)) in
  sys_exit((wst + w0 + w1 + w2 + w3) >= 0 ? rc : 1);
