// dfi_discferret_pure_gs_gate.gs
// Pure-GS zero-libc DiscFerret .dfi (DFE2) floppy flux image header & chunk framing validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn put_be16(s: ints, off: int, v: int) -> ints =
  let b1 = v % 256 in
  let b0 = (v / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  ints_set(s1, off + 1, b1);

fn put_be32(s: ints, off: int, v: int) -> ints =
  let b3 = v % 256 in
  let v1 = v / 256 in
  let b2 = v1 % 256 in
  let v2 = v1 / 256 in
  let b1 = v2 % 256 in
  let b0 = (v2 / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_be32_raw(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_blk(s: ints, off: int, cyl: int, head: int, sec: int, dlen: int) -> ints =
  let s1 = put_be16(s, off, cyl) in
  let s2 = put_be16(s1, off + 2, head) in
  let s3 = put_be16(s2, off + 4, sec) in
  put_be32(s3, off + 6, dlen);

fn zero_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

fn fill_16_step(s: ints, i: int) -> ints =
  put_blk(s, 4 + i * 11, i, i % 2, 0, 1);

fn init_valid_dfi(s: ints) -> ints =
  let s0 = iterate(zero_step, 256, s) in
  // Magic 'DFE2' (0..3)
  let s1 = ints_set(s0, 0, 68) in
  let s2 = ints_set(s1, 1, 70) in
  let s3 = ints_set(s2, 2, 69) in
  let s4 = ints_set(s3, 3, 50) in
  // Track 0: cyl=0, head=0, sec=0, data_len=16 -> ends at 4+10+16=30
  let s5 = put_blk(s4, 4, 0, 0, 0, 16) in
  // Track 1: cyl=0, head=1, sec=0, data_len=16 -> ends at 30+10+16=56
  put_blk(s5, 30, 0, 1, 0, 16);

// State: s[7900]=pos, s[7901]=buf_len, s[7902]=blk_cnt, s[7903]=err
fn walk_step(s: ints, idx: int) -> ints =
  let pos = ints_get(s, 7900, 0) in
  let blen = ints_get(s, 7901, 0) in
  let cnt = ints_get(s, 7902, 0) in
  let err = ints_get(s, 7903, 0) in
  let active = ((err == 0 ? 1 : 0) + (pos < blen ? 1 : 0)) == 2 ? 1 : 0 in
  let rem = (pos <= blen) ? (blen - pos) : 0 in
  let ok_hdr = (rem >= 10) ? 1 : 0 in
  let cyl = ints_get(s, pos, 0) * 256 + ints_get(s, pos + 1, 0) in
  let head = ints_get(s, pos + 2, 0) * 256 + ints_get(s, pos + 3, 0) in
  let sec = ints_get(s, pos + 4, 0) * 256 + ints_get(s, pos + 5, 0) in
  let d0 = ints_get(s, pos + 6, 0) in
  let d1 = ints_get(s, pos + 7, 0) in
  let d2 = ints_get(s, pos + 8, 0) in
  let d3 = ints_get(s, pos + 9, 0) in
  let d_hi = (d0 >= 128) ? 1 : 0 in
  let d0m = (d0 >= 128) ? (d0 - 128) : d0 in
  let dlen = d0m * 16777216 + d1 * 65536 + d2 * 256 + d3 in
  let pay_rem = (ok_hdr == 1) ? (rem - 10) : 0 in
  let ok_cyl = (cyl <= 85) ? 1 : 0 in
  let ok_head = (head <= 1) ? 1 : 0 in
  let ok_sec = (sec <= 1) ? 1 : 0 in
  let ok_dhi = (d_hi == 0) ? 1 : 0 in
  let ok_dmin = (dlen >= 1) ? 1 : 0 in
  let ok_dfit = (dlen <= pay_rem) ? 1 : 0 in
  let ok_sum = ok_hdr + ok_cyl + ok_head + ok_sec + ok_dhi + ok_dmin + ok_dfit in
  let step_ok = (ok_sum == 7) ? 1 : 0 in
  let new_pos = (active == 1) ? ((step_ok == 1) ? (pos + 10 + dlen) : pos) : pos in
  let new_cnt = (active == 1) ? ((step_ok == 1) ? (cnt + 1) : cnt) : cnt in
  let new_err = (active == 1) ? ((step_ok == 1) ? err : 1) : err in
  let s1 = ints_set(s, 7900, new_pos) in
  let s2 = ints_set(s1, 7902, new_cnt) in
  ints_set(s2, 7903, new_err);

fn validate_dfi(s: ints, tid: int, buf_len: int, exp: int) -> ints =
  let ok_len = (buf_len >= 15) ? 1 : 0 in
  let ok_m0 = (ints_get(s, 0, 0) == 68) ? 1 : 0 in
  let ok_m1 = (ints_get(s, 1, 0) == 70) ? 1 : 0 in
  let ok_m2 = (ints_get(s, 2, 0) == 69) ? 1 : 0 in
  let ok_m3 = (ints_get(s, 3, 0) == 50) ? 1 : 0 in
  let init_err = ((ok_len + ok_m0 + ok_m1 + ok_m2 + ok_m3) == 5) ? 0 : 1 in
  let z0 = ints_set(s, 7900, 4) in
  let z1 = ints_set(z0, 7901, buf_len) in
  let z2 = ints_set(z1, 7902, 0) in
  let z3 = ints_set(z2, 7903, init_err) in
  let z4 = iterate(walk_step, 16, z3) in
  let fpos = ints_get(z4, 7900, 0) in
  let fcnt = ints_get(z4, 7902, 0) in
  let ferr = ints_get(z4, 7903, 0) in
  let ok_err = (ferr == 0) ? 1 : 0 in
  let ok_cnt_min = (fcnt >= 1) ? 1 : 0 in
  let ok_cnt_max = (fcnt <= 16) ? 1 : 0 in
  let ok_exact = (fpos == buf_len) ? 1 : 0 in
  let got = ((ok_err + ok_cnt_min + ok_cnt_max + ok_exact) == 4) ? 1 : 0 in
  ints_set(z4, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 0, 56, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 1, 30, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_blk(s0, 4, 0, 0, 0, 1) in
  validate_dfi(s1, 2, 15, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 4, 85) in
  validate_dfi(s1, 3, 56, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 4, 40) in
  validate_dfi(s1, 4, 56, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 6, 1) in
  validate_dfi(s1, 5, 56, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 8, 1) in
  validate_dfi(s1, 6, 56, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_blk(s0, 30, 85, 1, 1, 16) in
  validate_dfi(s1, 7, 56, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = iterate(fill_16_step, 16, s0) in
  validate_dfi(s1, 8, 180, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_blk(s0, 4, 0, 0, 0, 26) in
  validate_dfi(s1, 9, 40, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_blk(s0, 56, 1, 0, 0, 16) in
  validate_dfi(s1, 10, 82, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_blk(s0, 4, 79, 0, 1, 16) in
  let s2 = put_blk(s1, 30, 79, 1, 1, 16) in
  validate_dfi(s2, 11, 56, 1);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 12, 0, 0);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 13, 3, 0);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 14, 4, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 15, 13, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 16, 14, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = ints_set(s0, 0, 69) in
  validate_dfi(s1, 17, 56, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = ints_set(s0, 1, 71) in
  validate_dfi(s1, 18, 56, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = ints_set(s0, 2, 70) in
  validate_dfi(s1, 19, 56, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = ints_set(s0, 3, 49) in
  validate_dfi(s1, 20, 56, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = ints_set(s0, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  validate_dfi(s4, 21, 56, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 4, 86) in
  validate_dfi(s1, 22, 56, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 4, 256) in
  validate_dfi(s1, 23, 56, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 30, 86) in
  validate_dfi(s1, 24, 56, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 6, 2) in
  validate_dfi(s1, 25, 56, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 32, 2) in
  validate_dfi(s1, 26, 56, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 8, 2) in
  validate_dfi(s1, 27, 56, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 34, 3) in
  validate_dfi(s1, 28, 56, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be16(s0, 6, 65535) in
  validate_dfi(s1, 29, 56, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be32(s0, 10, 0) in
  validate_dfi(s1, 30, 56, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be32(s0, 36, 0) in
  validate_dfi(s1, 31, 56, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be32_raw(s0, 10, 128, 0, 0, 1) in
  validate_dfi(s1, 32, 56, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be32_raw(s0, 36, 128, 0, 0, 1) in
  validate_dfi(s1, 33, 56, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be32(s0, 10, 100) in
  validate_dfi(s1, 34, 56, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_be32(s0, 36, 17) in
  validate_dfi(s1, 35, 56, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 36, 55, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 37, 57, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 38, 60, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 39, 65, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = put_blk(s0, 56, 1, 0, 0, 1) in
  validate_dfi(s1, 40, 66, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  let s1 = iterate(fill_16_step, 16, s0) in
  let s2 = put_blk(s1, 180, 16, 0, 0, 1) in
  validate_dfi(s2, 41, 191, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 42, 29, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_dfi(s) in
  validate_dfi(s0, 43, 31, 0);

fn sum_pass_step(s: ints, i: int) -> ints =
  let acc = ints_get(s, 7938, 0) in
  let p = ints_get(s, 7944 + i, 0) in
  ints_set(s, 7938, acc + p);

fn run_grp0(s: ints) -> ints =
  let a1 = run_t00(s) in
  let a2 = run_t01(a1) in
  let a3 = run_t02(a2) in
  let a4 = run_t03(a3) in
  let a5 = run_t04(a4) in
  let a6 = run_t05(a5) in
  let a7 = run_t06(a6) in
  let a8 = run_t07(a7) in
  let a9 = run_t08(a8) in
  let a10 = run_t09(a9) in
  let a11 = run_t10(a10) in
  a11;

fn run_grp1(s: ints) -> ints =
  let b1 = run_t11(s) in
  let b2 = run_t12(b1) in
  let b3 = run_t13(b2) in
  let b4 = run_t14(b3) in
  let b5 = run_t15(b4) in
  let b6 = run_t16(b5) in
  let b7 = run_t17(b6) in
  let b8 = run_t18(b7) in
  let b9 = run_t19(b8) in
  let b10 = run_t20(b9) in
  let b11 = run_t21(b10) in
  b11;

fn run_grp2(s: ints) -> ints =
  let c1 = run_t22(s) in
  let c2 = run_t23(c1) in
  let c3 = run_t24(c2) in
  let c4 = run_t25(c3) in
  let c5 = run_t26(c4) in
  let c6 = run_t27(c5) in
  let c7 = run_t28(c6) in
  let c8 = run_t29(c7) in
  let c9 = run_t30(c8) in
  let c10 = run_t31(c9) in
  let c11 = run_t32(c10) in
  c11;

fn run_grp3(s: ints) -> ints =
  let d1 = run_t33(s) in
  let d2 = run_t34(d1) in
  let d3 = run_t35(d2) in
  let d4 = run_t36(d3) in
  let d5 = run_t37(d4) in
  let d6 = run_t38(d5) in
  let d7 = run_t39(d6) in
  let d8 = run_t40(d7) in
  let d9 = run_t41(d8) in
  let d10 = run_t42(d9) in
  let d11 = run_t43(d10) in
  d11;

fn main(s: ints) -> ints =
  let g0 = run_grp0(s) in
  let g1 = run_grp1(g0) in
  let g2 = run_grp2(g1) in
  let g3 = run_grp3(g2) in
  let z0 = ints_set(g3, 7938, 0) in
  let z1 = iterate(sum_pass_step, 44, z0) in
  let pc = ints_get(z1, 7938, 0) in
  let overall = (pc == 44) ? 1 : 0 in
  let w0 = ints_set(z1, 7936, 1145455924) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
