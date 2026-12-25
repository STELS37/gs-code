// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch08/gs_greenchat_mjs_yield_margin_retention.gs
// Real cli_argc/cli_argv_byte/sys_write_i64/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest              -> prints SELFTEST_OK=4/4\n, exit 0 (else 1)
//   --residual <18 ints>    -> prints residual + \n, exit 0
//   --blocker-mask <18 ints>-> prints blocker mask + \n, exit 0
//   invalid argc/mode       -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn imin(a:int, b:int) -> int = a < b ? a : b;
fn imax(a:int, b:int) -> int = a > b ? a : b;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_res_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 114) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 115) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 100) == 1 && eq_b(ai, 7, 117) == 1 && eq_b(ai, 8, 97) == 1 &&
  eq_b(ai, 9, 108) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_blk_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 98) == 1 &&
  eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 111) == 1 && eq_b(ai, 5, 99) == 1 &&
  eq_b(ai, 6, 107) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 114) == 1 &&
  eq_b(ai, 9, 45) == 1 && eq_b(ai, 10, 109) == 1 && eq_b(ai, 11, 97) == 1 &&
  eq_b(ai, 12, 115) == 1 && eq_b(ai, 13, 107) == 1 && eq_b(ai, 14, 0) == 1 ? 1 : 0;

fn parse_i9(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
  let c9 = cli_argv_byte(ai, 9) in
  c0 == 45 ? -1 :
  is_dig(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? -1 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? -1 :
  let v7 = v6 * 10 + (c7 - 48) in
  c8 == 0 ? v7 : (is_dig(c8) == 0 ? -1 :
  let v8 = v7 * 10 + (c8 - 48) in
  c9 == 0 ? v8 : -1))))))));

fn in_r(v:int, lo:int, hi:int) -> int = (v >= lo && v <= hi) ? 1 : 0;

fn valid_lo(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int) -> int =
  in_r(a0, 0, 100000000) == 1 && in_r(a1, 0, 100000) == 1 && in_r(a2, 0, 100000) == 1 &&
  in_r(a3, 0, 100000) == 1 && in_r(a4, 0, 100000) == 1 && in_r(a5, 0, 100000) == 1 &&
  in_r(a6, 0, 10000) == 1 && in_r(a7, 0, 100000) == 1 && in_r(a8, 1, 100000000) == 1 ? 1 : 0;

fn valid_hi(a9:int, a10:int, a11:int, a12:int, a13:int, a14:int, a15:int, a16:int, a17:int) -> int =
  in_r(a9, 0, 100000) == 1 && in_r(a10, 0, 100000) == 1 && in_r(a11, 0, 100000) == 1 &&
  in_r(a12, 0, 100000000) == 1 && in_r(a13, 0, 100000000) == 1 && in_r(a14, 0, 100000) == 1 &&
  in_r(a15, 0, 1) == 1 && in_r(a16, 0, 10000) == 1 && in_r(a17, 0, 100000000) == 1 ? 1 : 0;

fn retained_aum(as_of:int, max_age:int, aum:int, has_fc:int, fc_ret:int, fc_as_of:int) -> int =
  (has_fc != 1 || aum < 0 || aum > 100000000 || fc_ret < 0 || fc_ret > 10000 ||
   fc_as_of > as_of || as_of - fc_as_of > max_age) ? 0 : (aum * fc_ret) / 10000;

fn pub_apr(mkt:int, prem:int, vip:int, max_loy:int, adv:int, pool:int, risk:int,
           margin:int, aum:int, twap:int) -> int =
  let ratio = (aum <= 0 || aum > 100000000 || twap < 0 || twap > 100000000) ? 0 : imin(10000, (twap * 10000) / aum) in
  let loy = (max_loy * ratio) / 10000 in
  let comp = mkt + prem + vip + loy in
  let after = imax(0, pool - risk - margin) in
  imin(comp, imin(adv, after));

fn ret_residual(pool:int, risk:int, ret:int, pub:int) -> int =
  imax(0, (ret * pool) / 10000 - (ret * pub) / 10000 - (ret * risk) / 10000);

fn ret_mask(as_of:int, max_age:int, pool:int, risk:int, margin:int, min_prem:int,
            min_ret:int, max_short:int, prem:int, aum:int, has_fc:int, fc_as_of:int,
            ret:int, residual:int, comp:int, pub:int) -> int =
  let min_margin = (ret * margin) / 10000 in
  let port_ret_bp = aum == 0 ? 10000 : (ret * 10000) / aum in
  let w_short = ret == 0 ? 0 : imax(0, comp - pub) in
  (prem < min_prem ? 1 : 0) +
  (has_fc == 0 && aum > 0 ? 2 : 0) +
  (has_fc == 1 && fc_as_of > as_of ? 4 : 0) +
  (has_fc == 1 && fc_as_of <= as_of && as_of - fc_as_of > max_age ? 8 : 0) +
  (ret > 0 && residual < min_margin ? 16 : 0) +
  (port_ret_bp < min_ret ? 32 : 0) +
  (w_short > max_short ? 64 : 0) +
  (aum == 0 ? 128 : 0);

fn write_ok4(fd:int) -> int =
  let w0 = sys_write_byte(fd, 83) in
  let w1 = sys_write_byte(fd, 69) in
  let w2 = sys_write_byte(fd, 76) in
  let w3 = sys_write_byte(fd, 70) in
  let w4 = sys_write_byte(fd, 84) in
  let w5 = sys_write_byte(fd, 69) in
  let w6 = sys_write_byte(fd, 83) in
  let w7 = sys_write_byte(fd, 84) in
  let w8 = sys_write_byte(fd, 95) in
  let w9 = sys_write_byte(fd, 79) in
  let w10 = sys_write_byte(fd, 75) in
  let w11 = sys_write_byte(fd, 61) in
  let w12 = sys_write_byte(fd, 52) in
  let w13 = sys_write_byte(fd, 47) in
  let w14 = sys_write_byte(fd, 52) in
  let w15 = sys_write_byte(fd, 10) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15;

fn run_selftest(x:int) -> int =
  let ret1 = retained_aum(1000, 300, 100000, 1, 8000, 950) in
  let pub1 = pub_apr(400, 100, 50, 50, 800, 900, 100, 150, 100000, 50000) in
  let res1 = ret_residual(900, 100, ret1, pub1) in
  let m1 = ret_mask(1000, 300, 900, 100, 150, 50, 7000, 50, 100, 100000, 1, 950, ret1, res1, 575, pub1) in
  let ret2 = retained_aum(1000, 300, 100000, 0, 8000, 950) in
  let res2 = ret_residual(900, 100, ret2, pub1) in
  let m2 = ret_mask(1000, 300, 900, 100, 150, 50, 7000, 50, 100, 100000, 0, 950, ret2, res2, 575, pub1) in
  let ok = (res1 == 1800 ? 1 : 0) + (m1 == 0 ? 1 : 0) + (m2 == 34 ? 1 : 0) + (res2 == 0 ? 1 : 0) in
  ok == 4 ? 0 : 1;

fn emit_i64_nl(v:int) -> int =
  let a = sys_write_i64(1, v) in
  let b = sys_write_byte(1, 10) in
  (a >= 0 && b >= 0) ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let rf = ac == 20 ? is_res_flag(1) : 0 in
  let bf = ac == 20 ? is_blk_flag(1) : 0 in
  let run = (rf == 1 || bf == 1) ? 1 : 0 in
  let a0 = run == 1 ? parse_i9(2) : 0 in
  let a1 = run == 1 ? parse_i9(3) : 0 in
  let a2 = run == 1 ? parse_i9(4) : 0 in
  let a3 = run == 1 ? parse_i9(5) : 0 in
  let a4 = run == 1 ? parse_i9(6) : 0 in
  let a5 = run == 1 ? parse_i9(7) : 0 in
  let a6 = run == 1 ? parse_i9(8) : 0 in
  let a7 = run == 1 ? parse_i9(9) : 0 in
  let a8 = run == 1 ? parse_i9(10) : 0 in
  let a9 = run == 1 ? parse_i9(11) : 0 in
  let a10 = run == 1 ? parse_i9(12) : 0 in
  let a11 = run == 1 ? parse_i9(13) : 0 in
  let a12 = run == 1 ? parse_i9(14) : 0 in
  let a13 = run == 1 ? parse_i9(15) : 0 in
  let a14 = run == 1 ? parse_i9(16) : 0 in
  let a15 = run == 1 ? parse_i9(17) : 0 in
  let a16 = run == 1 ? parse_i9(18) : 0 in
  let a17 = run == 1 ? parse_i9(19) : 0 in
  let vok = (run == 1 && valid_lo(a0, a1, a2, a3, a4, a5, a6, a7, a8) == 1 && valid_hi(a9, a10, a11, a12, a13, a14, a15, a16, a17) == 1) ? 1 : 0 in
  let ret = vok == 1 ? retained_aum(a0, a8, a12, a15, a16, a17) : 0 in
  let pub = vok == 1 ? pub_apr(a1, a9, a14, a11, a10, a2, a3, a4, a12, a13) : 0 in
  let res = vok == 1 ? ret_residual(a2, a3, ret, pub) : -1 in
  let ratio = (vok == 1 && a12 > 0) ? imin(10000, (a13 * 10000) / a12) : 0 in
  let comp = vok == 1 ? a1 + a9 + a14 + (a11 * ratio) / 10000 : 0 in
  let m = vok == 1 ? ret_mask(a0, a8, a2, a3, a4, a5, a6, a7, a9, a12, a15, a17, ret, res, comp, pub) : -1 in
  let st_rc = st == 1 ? run_selftest(0) : 1 in
  let w_ok = (st == 1 && st_rc == 0) ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 52) + sys_write_byte(1, 47) + sys_write_byte(1, 52) + sys_write_byte(1, 10) : 0 in
  let w_v = rf == 1 ? sys_write_i64(1, res) + sys_write_byte(1, 10) : (bf == 1 ? sys_write_i64(1, m) + sys_write_byte(1, 10) : 0) in
  let rc = ac < 2 ? 2 : (st == 1 ? st_rc : (rf == 1 ? 0 : (bf == 1 ? 0 : 2))) in
  sys_exit((w_ok + w_v) >= 0 ? rc : 1);
