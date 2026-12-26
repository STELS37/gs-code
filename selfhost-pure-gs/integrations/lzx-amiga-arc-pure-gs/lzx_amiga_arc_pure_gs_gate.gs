// lzx_amiga_arc_pure_gs_gate.gs
// Pure-GS zero-libc Amiga .lzx archive 10-byte header & 31-byte member entry validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn put_le32(s: ints, off: int, v: int) -> ints =
  let b0 = v % 256 in
  let v1 = v / 256 in
  let b1 = v1 % 256 in
  let v2 = v1 / 256 in
  let b2 = v2 % 256 in
  let b3 = (v2 / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn put_le32_raw(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  let s3 = ints_set(s2, off + 2, b2) in
  ints_set(s3, off + 3, b3);

fn zero_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

fn fill_a_step(s: ints, i: int) -> ints =
  ints_set(s, 41 + i, 65 + (i % 26));

// Canonical valid LZX header: 10B info + 31B entry + 8B filename 'demo.txt' + 4B comment + 64B packed = 117B
fn init_valid_lzx(s: ints) -> ints =
  let s0 = iterate(zero_step, 320, s) in
  // Info Header magic 'LZX'
  let s1 = ints_set(s0, 0, 76) in
  let s2 = ints_set(s1, 1, 90) in
  let s3 = ints_set(s2, 2, 88) in
  // unpacked_size (12..15) = 128
  let s4 = put_le32(s3, 12, 128) in
  // packed_size (16..19) = 64
  let s5 = put_le32(s4, 16, 64) in
  // machine_type (20) = 10 (Amiga)
  let s6 = ints_set(s5, 20, 10) in
  // pack_mode (21) = 2 (normal)
  let s7 = ints_set(s6, 21, 2) in
  // filename_len (23) = 8
  let s8 = ints_set(s7, 23, 8) in
  // comment_len (24) = 4
  let s9 = ints_set(s8, 24, 4) in
  // filename 'demo.txt' at 41..48
  let s10 = ints_set(s9, 41, 100) in
  let s11 = ints_set(s10, 42, 101) in
  let s12 = ints_set(s11, 43, 109) in
  let s13 = ints_set(s12, 44, 111) in
  let s14 = ints_set(s13, 45, 46) in
  let s15 = ints_set(s14, 46, 116) in
  let s16 = ints_set(s15, 47, 120) in
  ints_set(s16, 48, 116);

// Check filename byte at 41+i for printable ASCII (32..126) and no '..' traversal
// Uses s[7900]=prev_dot, s[7901]=bad_fn, s[7902]=fn_len
fn check_fn_step(s: ints, i: int) -> ints =
  let fn_len = ints_get(s, 7902, 0) in
  let active = (i < fn_len) ? 1 : 0 in
  let ch = ints_get(s, 41 + i, 0) in
  let printable = ((ch >= 32) ? 1 : 0) + ((ch <= 126) ? 1 : 0) in
  let bad_ch = (active == 1) ? ((printable == 2) ? 0 : 1) : 0 in
  let is_dot = (active == 1) ? ((ch == 46) ? 1 : 0) : 0 in
  let prev_dot = ints_get(s, 7900, 0) in
  let bad_dot = (is_dot == 1) ? prev_dot : 0 in
  let prev_bad = ints_get(s, 7901, 0) in
  let new_bad = prev_bad + bad_ch + bad_dot in
  let s1 = ints_set(s, 7900, is_dot) in
  ints_set(s1, 7901, new_bad);

fn validate_lzx(s: ints, tid: int, buf_len: int, exp: int) -> ints =
  let fn_len = ints_get(s, 23, 0) in
  let cm_len = ints_get(s, 24, 0) in
  let z0 = ints_set(s, 7900, 0) in
  let z1 = ints_set(z0, 7901, 0) in
  let z2 = ints_set(z1, 7902, fn_len) in
  let z3 = iterate(check_fn_step, 255, z2) in
  let bad_fn = ints_get(z3, 7901, 0) in
  let ok_len = (buf_len >= 41) ? 1 : 0 in
  let ok_m0 = (ints_get(z3, 0, 0) == 76) ? 1 : 0 in
  let ok_m1 = (ints_get(z3, 1, 0) == 90) ? 1 : 0 in
  let ok_m2 = (ints_get(z3, 2, 0) == 88) ? 1 : 0 in
  let u0 = ints_get(z3, 12, 0) in
  let u1 = ints_get(z3, 13, 0) in
  let u2 = ints_get(z3, 14, 0) in
  let u3 = ints_get(z3, 15, 0) in
  let u_hi = (u3 >= 128) ? 1 : 0 in
  let u3m = (u3 >= 128) ? (u3 - 128) : u3 in
  let u_lo = u0 + u1 * 256 + u2 * 65536 + u3m * 16777216 in
  let p0 = ints_get(z3, 16, 0) in
  let p1 = ints_get(z3, 17, 0) in
  let p2 = ints_get(z3, 18, 0) in
  let p3 = ints_get(z3, 19, 0) in
  let p_hi = (p3 >= 128) ? 1 : 0 in
  let p3m = (p3 >= 128) ? (p3 - 128) : p3 in
  let p_lo = p0 + p1 * 256 + p2 * 65536 + p3m * 16777216 in
  let mt = ints_get(z3, 20, 0) in
  let pm = ints_get(z3, 21, 0) in
  let ok_u_hi = (u_hi == 0) ? 1 : 0 in
  let ok_p_hi = (p_hi == 0) ? 1 : 0 in
  let ok_mt = (mt <= 20) ? 1 : 0 in
  let ok_pm0 = (pm == 0) ? 1 : 0 in
  let ok_pm2 = (pm == 2) ? 1 : 0 in
  let ok_pm = ((ok_pm0 + ok_pm2) == 1) ? 1 : 0 in
  let ok_store = (pm == 0) ? ((p_lo == u_lo) ? 1 : 0) : 1 in
  let ok_fn_min = (fn_len >= 1) ? 1 : 0 in
  let ok_fn_max = (fn_len <= 255) ? 1 : 0 in
  let ok_cm_max = (cm_len <= 255) ? 1 : 0 in
  let ok_fn_ch = (bad_fn == 0) ? 1 : 0 in
  let meta = 41 + fn_len + cm_len in
  let ok_meta = (meta <= buf_len) ? 1 : 0 in
  let rem = (ok_meta == 1) ? (buf_len - meta) : 0 in
  let ok_fit = (p_lo <= rem) ? 1 : 0 in
  let ok_a = ok_len + ok_m0 + ok_m1 + ok_m2 + ok_u_hi + ok_p_hi in
  let ok_b = ok_mt + ok_pm + ok_store + ok_fn_min + ok_fn_max in
  let ok_c = ok_cm_max + ok_fn_ch + ok_meta + ok_fit in
  let ok_sum = ok_a + ok_b + ok_c in
  let got = (ok_sum == 15) ? 1 : 0 in
  ints_set(z3, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 0, 117, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 1, 256, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 21, 0) in
  let s2 = put_le32(s1, 12, 128) in
  let s3 = put_le32(s2, 16, 128) in
  validate_lzx(s3, 2, 181, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 21, 0) in
  let s2 = put_le32(s1, 12, 0) in
  let s3 = put_le32(s2, 16, 0) in
  validate_lzx(s3, 3, 53, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 20, 0) in
  validate_lzx(s1, 4, 117, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 20, 20) in
  validate_lzx(s1, 5, 117, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 24, 0) in
  validate_lzx(s1, 6, 113, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 24, 255) in
  validate_lzx(s1, 7, 368, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 23, 1) in
  let s2 = ints_set(s1, 41, 97) in
  validate_lzx(s2, 8, 110, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 23, 255) in
  let s2 = iterate(fill_a_step, 255, s1) in
  validate_lzx(s2, 9, 364, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 41, 46) in
  let s2 = ints_set(s1, 42, 97) in
  validate_lzx(s2, 10, 117, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 3, 255) in
  validate_lzx(s1, 11, 117, 1);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 10, 15) in
  validate_lzx(s1, 12, 117, 1);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = put_le32_raw(s0, 25, 255, 255, 255, 255) in
  validate_lzx(s1, 13, 117, 1);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 14, 0, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 15, 3, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 16, 10, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 17, 40, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 18, 116, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 0, 77) in
  validate_lzx(s1, 19, 117, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 1, 89) in
  validate_lzx(s1, 20, 117, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 2, 89) in
  validate_lzx(s1, 21, 117, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 0, 108) in
  validate_lzx(s1, 22, 117, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  validate_lzx(s3, 23, 117, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 20, 21) in
  validate_lzx(s1, 24, 117, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 20, 255) in
  validate_lzx(s1, 25, 117, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 21, 1) in
  validate_lzx(s1, 26, 117, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 21, 3) in
  validate_lzx(s1, 27, 117, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 21, 255) in
  validate_lzx(s1, 28, 117, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 21, 0) in
  validate_lzx(s1, 29, 117, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 23, 0) in
  validate_lzx(s1, 30, 109, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 41, 46) in
  let s2 = ints_set(s1, 42, 46) in
  validate_lzx(s2, 31, 117, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 43, 46) in
  let s2 = ints_set(s1, 44, 46) in
  validate_lzx(s2, 32, 117, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 47, 46) in
  let s2 = ints_set(s1, 48, 46) in
  validate_lzx(s2, 33, 117, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 41, 0) in
  validate_lzx(s1, 34, 117, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 41, 31) in
  validate_lzx(s1, 35, 117, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 41, 127) in
  validate_lzx(s1, 36, 117, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 41, 200) in
  validate_lzx(s1, 37, 117, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = put_le32_raw(s0, 12, 0, 0, 0, 128) in
  validate_lzx(s1, 38, 117, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = put_le32_raw(s0, 16, 0, 0, 0, 128) in
  validate_lzx(s1, 39, 117, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = put_le32(s0, 16, 65) in
  validate_lzx(s1, 40, 117, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = put_le32(s0, 16, 1000000) in
  validate_lzx(s1, 41, 117, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  let s1 = ints_set(s0, 24, 100) in
  validate_lzx(s1, 42, 117, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_lzx(s) in
  validate_lzx(s0, 43, 52, 0);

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
  let w0 = ints_set(z1, 7936, 1280989236) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
