// cdt_amstrad_tape_pure_gs_gate.gs
// Pure-GS zero-libc Amstrad CPC .cdt (ZXTape!) 10-byte header & block framing validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn put_le16(s: ints, off: int, v: int) -> ints =
  let b0 = v % 256 in
  let b1 = (v / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  ints_set(s1, off + 1, b1);

fn put_le24(s: ints, off: int, v: int) -> ints =
  let b0 = v % 256 in
  let v1 = v / 256 in
  let b1 = v1 % 256 in
  let b2 = (v1 / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  let s2 = ints_set(s1, off + 1, b1) in
  ints_set(s2, off + 2, b2);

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

fn fill_16_pause_step(s: ints, i: int) -> ints =
  // each 0x20 pause block is 3 bytes (id + LE16)
  ints_set(s, 10 + i * 3, 32);

// Canonical valid CDT: 10B header + 0x10 block (1+4+4=9B) + 0x20 pause (3B) = 22B
fn init_valid_cdt(s: ints) -> ints =
  let s0 = iterate(zero_step, 160, s) in
  // Magic 'ZXTape!' (0..6) + 0x1A (7)
  let s1 = ints_set(s0, 0, 90) in
  let s2 = ints_set(s1, 1, 88) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 97) in
  let s5 = ints_set(s4, 4, 112) in
  let s6 = ints_set(s5, 5, 101) in
  let s7 = ints_set(s6, 6, 33) in
  let s8 = ints_set(s7, 7, 26) in
  // major_ver=1, minor_ver=20
  let s9 = ints_set(s8, 8, 1) in
  let s10 = ints_set(s9, 9, 20) in
  // Block 0: 0x10 standard speed data, len=4 -> 10..18 (9 bytes)
  let s11 = ints_set(s10, 10, 16) in
  let s12 = put_le16(s11, 13, 4) in
  // Block 1: 0x20 pause -> 19..21 (3 bytes)
  ints_set(s12, 19, 32);

// State: s[7900]=pos, s[7901]=buf_len, s[7902]=blk_cnt, s[7903]=err
fn walk_step(s: ints, idx: int) -> ints =
  let pos = ints_get(s, 7900, 0) in
  let blen = ints_get(s, 7901, 0) in
  let cnt = ints_get(s, 7902, 0) in
  let err = ints_get(s, 7903, 0) in
  let active = ((err == 0 ? 1 : 0) + (pos < blen ? 1 : 0)) == 2 ? 1 : 0 in
  let rem = (pos <= blen) ? (blen - pos) : 0 in
  let bid = ints_get(s, pos, 0) in
  // 0x10: standard speed (1 + 4 + LE16 at pos+3)
  let len10 = ints_get(s, pos + 3, 0) + ints_get(s, pos + 4, 0) * 256 in
  let need10 = 5 + len10 in
  let ok10 = (rem >= 5) ? ((need10 <= rem) ? 1 : 0) : 0 in
  // 0x11: turbo speed (1 + 18 + LE24 at pos+16)
  let len11 = ints_get(s, pos + 16, 0) + ints_get(s, pos + 17, 0) * 256 + ints_get(s, pos + 18, 0) * 65536 in
  let need11 = 19 + len11 in
  let ok11 = (rem >= 19) ? ((need11 <= rem) ? 1 : 0) : 0 in
  // 0x12: pure tone (5)
  let ok12 = (rem >= 5) ? 1 : 0 in
  // 0x13: pulse sequence (2 + count*2)
  let need13 = 2 + ints_get(s, pos + 1, 0) * 2 in
  let ok13 = (rem >= 2) ? ((need13 <= rem) ? 1 : 0) : 0 in
  // 0x20: pause (3)
  let ok20 = (rem >= 3) ? 1 : 0 in
  // 0x30: text description (2 + len)
  let need30 = 2 + ints_get(s, pos + 1, 0) in
  let ok30 = (rem >= 2) ? ((need30 <= rem) ? 1 : 0) : 0 in
  // 0x32: archive info (3 + LE16)
  let len32 = ints_get(s, pos + 1, 0) + ints_get(s, pos + 2, 0) * 256 in
  let need32 = 3 + len32 in
  let ok32 = (rem >= 3) ? ((need32 <= rem) ? 1 : 0) : 0 in
  // 0x35: custom info (21 + LE32 at pos+17, bit-31 clear)
  let c0 = ints_get(s, pos + 17, 0) in
  let c1 = ints_get(s, pos + 18, 0) in
  let c2 = ints_get(s, pos + 19, 0) in
  let c3 = ints_get(s, pos + 20, 0) in
  let c_hi = (c3 >= 128) ? 1 : 0 in
  let c3m = (c3 >= 128) ? (c3 - 128) : c3 in
  let len35 = c0 + c1 * 256 + c2 * 65536 + c3m * 16777216 in
  let ok35 = (rem >= 21) ? ((c_hi == 0) ? ((len35 <= (rem - 21)) ? 1 : 0) : 0) : 0 in
  let need35 = (ok35 == 1) ? (21 + len35) : 0 in
  let is10 = (bid == 16) ? 1 : 0 in
  let is11 = (bid == 17) ? 1 : 0 in
  let is12 = (bid == 18) ? 1 : 0 in
  let is13 = (bid == 19) ? 1 : 0 in
  let is20 = (bid == 32) ? 1 : 0 in
  let is30 = (bid == 48) ? 1 : 0 in
  let is32 = (bid == 50) ? 1 : 0 in
  let is35 = (bid == 53) ? 1 : 0 in
  let step_ok = is10 * ok10 + is11 * ok11 + is12 * ok12 + is13 * ok13 + is20 * ok20 + is30 * ok30 + is32 * ok32 + is35 * ok35 in
  let step_need = is10 * need10 + is11 * need11 + is12 * 5 + is13 * need13 + is20 * 3 + is30 * need30 + is32 * need32 + is35 * need35 in
  let new_pos = (active == 1) ? ((step_ok == 1) ? (pos + step_need) : pos) : pos in
  let new_cnt = (active == 1) ? ((step_ok == 1) ? (cnt + 1) : cnt) : cnt in
  let new_err = (active == 1) ? ((step_ok == 1) ? err : 1) : err in
  let s1 = ints_set(s, 7900, new_pos) in
  let s2 = ints_set(s1, 7902, new_cnt) in
  ints_set(s2, 7903, new_err);

fn validate_cdt(s: ints, tid: int, buf_len: int, exp: int) -> ints =
  let ok_blen = (buf_len >= 10) ? 1 : 0 in
  let ok_m0 = (ints_get(s, 0, 0) == 90) ? 1 : 0 in
  let ok_m1 = (ints_get(s, 1, 0) == 88) ? 1 : 0 in
  let ok_m2 = (ints_get(s, 2, 0) == 84) ? 1 : 0 in
  let ok_m3 = (ints_get(s, 3, 0) == 97) ? 1 : 0 in
  let ok_m4 = (ints_get(s, 4, 0) == 112) ? 1 : 0 in
  let ok_m5 = (ints_get(s, 5, 0) == 101) ? 1 : 0 in
  let ok_m6 = (ints_get(s, 6, 0) == 33) ? 1 : 0 in
  let ok_m7 = (ints_get(s, 7, 0) == 26) ? 1 : 0 in
  let ok_maj = (ints_get(s, 8, 0) == 1) ? 1 : 0 in
  let ok_min = (ints_get(s, 9, 0) <= 20) ? 1 : 0 in
  let init_err = ((ok_blen + ok_m0 + ok_m1 + ok_m2 + ok_m3 + ok_m4 + ok_m5 + ok_m6 + ok_m7 + ok_maj + ok_min) == 11) ? 0 : 1 in
  let z0 = ints_set(s, 7900, 10) in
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
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 0, 22, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 1, 19, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 32) in
  validate_cdt(s1, 2, 13, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 18) in
  validate_cdt(s1, 3, 15, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 19) in
  let s2 = ints_set(s1, 11, 3) in
  validate_cdt(s2, 4, 18, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 48) in
  let s2 = ints_set(s1, 11, 4) in
  validate_cdt(s2, 5, 16, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 50) in
  let s2 = put_le16(s1, 11, 6) in
  validate_cdt(s2, 6, 19, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 17) in
  let s2 = put_le24(s1, 26, 6) in
  validate_cdt(s2, 7, 35, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 53) in
  let s2 = put_le32(s1, 27, 5) in
  validate_cdt(s2, 8, 36, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 9, 0) in
  validate_cdt(s1, 9, 22, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = iterate(fill_16_pause_step, 16, s0) in
  validate_cdt(s1, 10, 58, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 11, 0, 0);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 12, 7, 0);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 13, 9, 0);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 14, 10, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 15, 14, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 0, 89) in
  validate_cdt(s1, 16, 22, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 1, 89) in
  validate_cdt(s1, 17, 22, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 2, 85) in
  validate_cdt(s1, 18, 22, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 6, 63) in
  validate_cdt(s1, 19, 22, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 7, 0) in
  validate_cdt(s1, 20, 22, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 8, 0) in
  validate_cdt(s1, 21, 22, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 8, 2) in
  validate_cdt(s1, 22, 22, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 9, 21) in
  validate_cdt(s1, 23, 22, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 0) in
  validate_cdt(s1, 24, 22, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 15) in
  validate_cdt(s1, 25, 22, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 144) in
  validate_cdt(s1, 26, 22, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 255) in
  validate_cdt(s1, 27, 22, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 19, 254) in
  validate_cdt(s1, 28, 22, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 29, 18, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 30, 21, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  validate_cdt(s0, 31, 23, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 17) in
  let s2 = put_le24(s1, 26, 0) in
  validate_cdt(s2, 32, 28, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 17) in
  let s2 = put_le24(s1, 26, 6) in
  validate_cdt(s2, 33, 34, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 18) in
  validate_cdt(s1, 34, 14, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 19) in
  let s2 = ints_set(s1, 11, 3) in
  validate_cdt(s2, 35, 17, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 19) in
  validate_cdt(s1, 36, 11, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 48) in
  let s2 = ints_set(s1, 11, 4) in
  validate_cdt(s2, 37, 15, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 48) in
  validate_cdt(s1, 38, 11, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 50) in
  let s2 = put_le16(s1, 11, 6) in
  validate_cdt(s2, 39, 18, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 50) in
  validate_cdt(s1, 40, 12, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 53) in
  let s2 = put_le32(s1, 27, 0) in
  validate_cdt(s2, 41, 30, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = ints_set(s0, 10, 53) in
  let s2 = put_le32_raw(s1, 27, 5, 0, 0, 128) in
  validate_cdt(s2, 42, 36, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_cdt(s) in
  let s1 = iterate(fill_16_pause_step, 16, s0) in
  let s2 = ints_set(s1, 58, 32) in
  validate_cdt(s2, 43, 61, 0);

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
  let w0 = ints_set(z1, 7936, 1128551476) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
