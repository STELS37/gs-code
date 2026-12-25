// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch06/gs_greenchat_mjs_yield_benchmark_shadow.gs
// Real cli_argc/cli_argv_byte/sys_write_i64/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                 -> prints SELFTEST_OK=4/4\n, exit 0 (else 1)
//   --row-mask <11 ints>       -> prints integer mask + \n, exit 0
//   --readiness-mask <9 ints>  -> prints integer mask + \n, exit 0
//   invalid argc/mode          -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn imin(a:int, b:int) -> int = a < b ? a : b;
fn imax(a:int, b:int) -> int = a > b ? a : b;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_row_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 114) == 1 &&
  eq_b(ai, 3, 111) == 1 && eq_b(ai, 4, 119) == 1 && eq_b(ai, 5, 45) == 1 &&
  eq_b(ai, 6, 109) == 1 && eq_b(ai, 7, 97) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 107) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_rdy_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 114) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 100) == 1 &&
  eq_b(ai, 6, 105) == 1 && eq_b(ai, 7, 110) == 1 && eq_b(ai, 8, 101) == 1 &&
  eq_b(ai, 9, 115) == 1 && eq_b(ai, 10, 115) == 1 && eq_b(ai, 11, 45) == 1 &&
  eq_b(ai, 12, 109) == 1 && eq_b(ai, 13, 97) == 1 && eq_b(ai, 14, 115) == 1 &&
  eq_b(ai, 15, 107) == 1 && eq_b(ai, 16, 0) == 1 ? 1 : 0;

fn parse_i8(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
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
  c8 == 0 ? v7 : -1)))))));

fn row_mask_core(as_of:int, obs:int, fetched:int, max_age:int, max_lag:int,
                 max_skew:int, promo:int, cap:int, min_cap:int,
                 row_liq:int, pol_liq:int) -> int =
  (as_of < 0 || obs < 0 || fetched < obs || max_age < 0 || max_lag < 0 ||
   max_skew < 0 || cap < 0 || min_cap < 0 ||
   row_liq < 1 || row_liq > 3 || pol_liq < 0 || pol_liq > 3) ? -1 :
  (obs > as_of + max_skew ? 1 : 0) +
  (fetched > as_of + max_skew ? 2 : 0) +
  (as_of >= obs && as_of - obs > max_age ? 4 : 0) +
  (fetched - obs > max_lag ? 8 : 0) +
  (promo != 0 ? 16 : 0) +
  (cap <= 0 ? 32 : 0) +
  (cap < min_cap ? 64 : 0) +
  (pol_liq != 0 && row_liq != pol_liq ? 128 : 0);

fn rdy_mask_core(sources:int, min_sources:int, domains:int, min_domains:int,
                 max_spread:int, cnt:int, a0:int, a1:int, a2:int) -> int =
  (sources < 0 || min_sources < 1 || domains < 0 || min_domains < 1 ||
   max_spread < 0 || max_spread > 100000 || cnt < 0 || cnt > 3 ||
   a0 < 0 || a0 > 100000 || a1 < 0 || a1 > 100000 || a2 < 0 || a2 > 100000) ? -1 :
  let b_src = sources < min_sources ? 1 : 0 in
  let b_dom = domains < min_domains ? 2 : 0 in
  let spread = cnt == 2 ? imax(a0, a1) - imin(a0, a1) :
               (cnt == 3 ? imax(imax(a0, a1), a2) - imin(imin(a0, a1), a2) : 0) in
  let b_spr = (cnt >= 2 && spread > max_spread) ? 4 : 0 in
  b_src + b_dom + b_spr;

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
  let c1 = row_mask_core(1000, 950, 960, 100, 50, 10, 0, 500000, 100000, 1, 1) == 0 ? 1 : 0 in
  let c2 = row_mask_core(1000, 950, 960, 100, 50, 10, 1, 500000, 100000, 1, 1) == 16 ? 1 : 0 in
  let c3 = rdy_mask_core(3, 2, 2, 2, 100, 3, 400, 450, 480) == 0 ? 1 : 0 in
  let c4 = rdy_mask_core(3, 2, 2, 2, 100, 3, 400, 450, 600) == 4 ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? (let z = write_ok4(1) in 0) : 1;

fn emit_i64_nl(v:int) -> int =
  let a = sys_write_i64(1, v) in
  let b = sys_write_byte(1, 10) in
  (a >= 0 && b >= 0) ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let rf = ac == 13 ? is_row_flag(1) : 0 in
  let df = ac == 11 ? is_rdy_flag(1) : 0 in
  let a0 = (rf == 1 || df == 1) ? parse_i8(2) : 0 in
  let a1 = (rf == 1 || df == 1) ? parse_i8(3) : 0 in
  let a2 = (rf == 1 || df == 1) ? parse_i8(4) : 0 in
  let a3 = (rf == 1 || df == 1) ? parse_i8(5) : 0 in
  let a4 = (rf == 1 || df == 1) ? parse_i8(6) : 0 in
  let a5 = (rf == 1 || df == 1) ? parse_i8(7) : 0 in
  let a6 = (rf == 1 || df == 1) ? parse_i8(8) : 0 in
  let a7 = (rf == 1 || df == 1) ? parse_i8(9) : 0 in
  let a8 = (rf == 1 || df == 1) ? parse_i8(10) : 0 in
  let a9 = rf == 1 ? parse_i8(11) : 0 in
  let a10 = rf == 1 ? parse_i8(12) : 0 in
  let rv = rf == 1 ? row_mask_core(a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10) : 0 in
  let dv = df == 1 ? rdy_mask_core(a0, a1, a2, a3, a4, a5, a6, a7, a8) : 0 in
  let st_rc = st == 1 ? (let c1 = row_mask_core(1000, 950, 960, 100, 50, 10, 0, 500000, 100000, 1, 1) == 0 ? 1 : 0 in
    let c2 = row_mask_core(1000, 950, 960, 100, 50, 10, 1, 500000, 100000, 1, 1) == 16 ? 1 : 0 in
    let c3 = rdy_mask_core(3, 2, 2, 2, 100, 3, 400, 450, 480) == 0 ? 1 : 0 in
    let c4 = rdy_mask_core(3, 2, 2, 2, 100, 3, 400, 450, 600) == 4 ? 1 : 0 in
    c1 + c2 + c3 + c4 == 4 ? 0 : 1) : 1 in
  let w_ok = (st == 1 && st_rc == 0) ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 52) + sys_write_byte(1, 47) + sys_write_byte(1, 52) + sys_write_byte(1, 10) : 0 in
  let w_v = rf == 1 ? sys_write_i64(1, rv) + sys_write_byte(1, 10) : (df == 1 ? sys_write_i64(1, dv) + sys_write_byte(1, 10) : 0) in
  let rc = ac < 2 ? 2 : (st == 1 ? st_rc : (rf == 1 ? 0 : (df == 1 ? 0 : 2))) in
  sys_exit((w_ok + w_v) >= 0 ? rc : 1);
