// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch09/gs_greenchat_mjs_capital_liquidity_stress.gs
// Real cli_argc/cli_argv_byte/sys_write_i64/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                -> prints SELFTEST_OK=4/4\n, exit 0 (else 1)
//   --max-safe <23 ints>      -> prints max safe amount + \n, exit 0
//   --verdict-mask <23 ints>  -> prints verdict mask + \n, exit 0
//   invalid argc/mode         -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn imin(a:int, b:int) -> int = a < b ? a : b;
fn in_r(v:int, lo:int, hi:int) -> int = (v >= lo && v <= hi) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_max_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 109) == 1 &&
  eq_b(ai, 3, 97) == 1 && eq_b(ai, 4, 120) == 1 && eq_b(ai, 5, 45) == 1 &&
  eq_b(ai, 6, 115) == 1 && eq_b(ai, 7, 97) == 1 && eq_b(ai, 8, 102) == 1 &&
  eq_b(ai, 9, 101) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_vrd_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 118) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 114) == 1 && eq_b(ai, 5, 100) == 1 &&
  eq_b(ai, 6, 105) == 1 && eq_b(ai, 7, 99) == 1 && eq_b(ai, 8, 116) == 1 &&
  eq_b(ai, 9, 45) == 1 && eq_b(ai, 10, 109) == 1 && eq_b(ai, 11, 97) == 1 &&
  eq_b(ai, 12, 115) == 1 && eq_b(ai, 13, 107) == 1 && eq_b(ai, 14, 0) == 1 ? 1 : 0;

fn parse_pos9(ai:int) -> int =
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
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? 0 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? 0 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? 0 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? 0 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? 0 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? 0 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? 0 :
  let v7 = v6 * 10 + (c7 - 48) in
  c8 == 0 ? v7 : (is_dig(c8) == 0 ? 0 :
  let v8 = v7 * 10 + (c8 - 48) in
  c9 == 0 ? v8 : 0))))))));

fn parse_i9s(ai:int) -> int =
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

fn valid_hdr(r0:int, r1:int, r2:int, r3:int, r4:int) -> int =
  in_r(r0, 0, 100000000) == 1 && in_r(r1, 0, 100000000) == 1 && r1 <= r0 &&
  in_r(r2, 1, 100000000) == 1 && in_r(r3, 0, 100000000) == 1 &&
  in_r(r4, 0, 100000000) == 1 ? 1 : 0;

fn valid_base(b0:int, b1:int, b2:int, b3:int, b4:int, b5:int) -> int =
  in_r(b0, -100000000, 100000000) == 1 && in_r(b1, -100000000, 100000000) == 1 &&
  in_r(b2, -100000000, 100000000) == 1 && in_r(b3, -100000000, 100000000) == 1 &&
  in_r(b4, -100000000, 100000000) == 1 && in_r(b5, -100000000, 100000000) == 1 ? 1 : 0;

fn valid_mono(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, hi:int) -> int =
  in_r(a0, 0, hi) == 1 && in_r(a1, 0, hi) == 1 && a1 >= a0 &&
  in_r(a2, 0, hi) == 1 && a2 >= a1 && in_r(a3, 0, hi) == 1 && a3 >= a2 &&
  in_r(a4, 0, hi) == 1 && a4 >= a3 && in_r(a5, 0, hi) == 1 && a5 >= a4 ? 1 : 0;

fn hcap(dep:int, bh:int, oh:int, rbp:int) -> int =
  let avail = bh - oh in
  let lbp = 10000 - rbp in
  avail < 0 ? 0 : (lbp == 0 ? dep : imin(dep, (avail * 10000) / lbp));

fn hres(cand:int, bh:int, oh:int, rbp:int) -> int =
  let red = (cand * rbp) / 10000 in
  bh - oh - (cand - red);

fn gblk(r0:int, r1:int, r2:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int) -> int =
  (r0 - r1 > r2 ? 1 : 0) + (b0 < 0 ? 2 : 0) + (b1 < 0 ? 4 : 0) +
  (b2 < 0 ? 8 : 0) + (b3 < 0 ? 16 : 0) + (b4 < 0 ? 32 : 0) + (b5 < 0 ? 64 : 0);

fn raw_ms_3(dep:int, b0:int, b1:int, b2:int, o0:int, o1:int, o2:int, p0:int, p1:int, p2:int) -> int =
  let c0 = imin(dep, hcap(dep, b0, o0, p0)) in
  let c1 = imin(c0, hcap(dep, b1, o1, p1)) in
  imin(c1, hcap(dep, b2, o2, p2));

fn sblk_3(cand:int, b0:int, b1:int, b2:int, o0:int, o1:int, o2:int, p0:int, p1:int, p2:int, w0:int, w1:int, w2:int) -> int =
  (hres(cand, b0, o0, p0) < 0 ? w0 : 0) +
  (hres(cand, b1, o1, p1) < 0 ? w1 : 0) +
  (hres(cand, b2, o2, p2) < 0 ? w2 : 0);

fn run_selftest(x:int) -> int =
  let ms1 = imin(raw_ms_3(500000, 300000, 300000, 300000, 50000, 50000, 50000, 5000, 5000, 5000),
                 raw_ms_3(500000, 300000, 300000, 300000, 50000, 50000, 50000, 5000, 5000, 5000)) in
  let gb1 = gblk(1000, 950, 100, 300000, 300000, 300000, 300000, 300000, 300000) in
  let sb1 = sblk_3(200000, 300000, 300000, 300000, 50000, 50000, 50000, 5000, 5000, 5000, 128, 256, 512) +
            sblk_3(200000, 300000, 300000, 300000, 50000, 50000, 50000, 5000, 5000, 5000, 1024, 2048, 4096) in
  let gb2 = gblk(1000, 800, 100, 300000, 300000, 300000, 300000, 300000, 300000) in
  let ok = (ms1 == 500000 ? 1 : 0) + (gb1 + sb1 == 0 ? 1 : 0) + (gb2 != 0 ? 1 : 0) + (gb2 == 1 ? 1 : 0) in
  ok == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let mf = ac == 25 ? is_max_flag(1) : 0 in
  let vf = ac == 25 ? is_vrd_flag(1) : 0 in
  let run = (mf == 1 || vf == 1) ? 1 : 0 in
  let r0 = run == 1 ? parse_i9s(2) : 0 in
  let r1 = run == 1 ? parse_i9s(3) : 0 in
  let r2 = run == 1 ? parse_i9s(4) : 0 in
  let r3 = run == 1 ? parse_i9s(5) : 0 in
  let r4 = run == 1 ? parse_i9s(6) : 0 in
  let b0 = run == 1 ? parse_i9s(7) : 0 in
  let b1 = run == 1 ? parse_i9s(8) : 0 in
  let b2 = run == 1 ? parse_i9s(9) : 0 in
  let b3 = run == 1 ? parse_i9s(10) : 0 in
  let b4 = run == 1 ? parse_i9s(11) : 0 in
  let b5 = run == 1 ? parse_i9s(12) : 0 in
  let o0 = run == 1 ? parse_i9s(13) : 0 in
  let o1 = run == 1 ? parse_i9s(14) : 0 in
  let o2 = run == 1 ? parse_i9s(15) : 0 in
  let o3 = run == 1 ? parse_i9s(16) : 0 in
  let o4 = run == 1 ? parse_i9s(17) : 0 in
  let o5 = run == 1 ? parse_i9s(18) : 0 in
  let p0 = run == 1 ? parse_i9s(19) : 0 in
  let p1 = run == 1 ? parse_i9s(20) : 0 in
  let p2 = run == 1 ? parse_i9s(21) : 0 in
  let p3 = run == 1 ? parse_i9s(22) : 0 in
  let p4 = run == 1 ? parse_i9s(23) : 0 in
  let p5 = run == 1 ? parse_i9s(24) : 0 in
  let vok = (run == 1 && valid_hdr(r0, r1, r2, r3, r4) == 1 && valid_base(b0, b1, b2, b3, b4, b5) == 1 && valid_mono(o0, o1, o2, o3, o4, o5, 100000000) == 1 && valid_mono(p0, p1, p2, p3, p4, p5, 10000) == 1) ? 1 : 0 in
  let gb = vok == 1 ? gblk(r0, r1, r2, b0, b1, b2, b3, b4, b5) : 0 in
  let ms = vok == 1 ? (gb != 0 ? 0 : imin(raw_ms_3(r3, b0, b1, b2, o0, o1, o2, p0, p1, p2), raw_ms_3(r3, b3, b4, b5, o3, o4, o5, p3, p4, p5))) : -1 in
  let sb = vok == 1 ? sblk_3(r4, b0, b1, b2, o0, o1, o2, p0, p1, p2, 128, 256, 512) + sblk_3(r4, b3, b4, b5, o3, o4, o5, p3, p4, p5, 1024, 2048, 4096) + (r4 > r3 ? 8192 : 0) : 0 in
  let vrd = vok == 1 ? gb + sb + ((gb == 0 && sb == 0 && r4 > ms) ? 16384 : 0) : -1 in
  let st_rc = st == 1 ? run_selftest(0) : 1 in
  let w_ok = (st == 1 && st_rc == 0) ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 52) + sys_write_byte(1, 47) + sys_write_byte(1, 52) + sys_write_byte(1, 10) : 0 in
  let w_v = mf == 1 ? sys_write_i64(1, ms) + sys_write_byte(1, 10) : (vf == 1 ? sys_write_i64(1, vrd) + sys_write_byte(1, 10) : 0) in
  let rc = ac < 2 ? 2 : (st == 1 ? st_rc : (mf == 1 ? 0 : (vf == 1 ? 0 : 2))) in
  sys_exit((w_ok + w_v) >= 0 ? rc : 1);
