// d81_c1581_disk_pure_gs_gate.gs
// Pure-GS zero-libc Commodore 1581 .d81 header sector 40/0 & BAM 40/1 validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn zero_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

fn init_bam_entries_step(s: ints, i: int) -> ints =
  ints_set(s, 272 + i * 6, 40);

fn fill_name_step(s: ints, i: int) -> ints =
  ints_set(s, 4 + i, 65 + (i % 16));

// Canonical valid D81 header (0..255) + BAM (256..511)
fn init_valid_d81(s: ints) -> ints =
  let s0 = iterate(zero_step, 520, s) in
  // Sector 40/0 header
  let s1 = ints_set(s0, 0, 40) in
  let s2 = ints_set(s1, 1, 3) in
  let s3 = ints_set(s2, 2, 68) in
  let s4 = ints_set(s3, 3, 0) in
  let s5 = iterate(fill_name_step, 16, s4) in
  // 0xA0 fillers at 20..21
  let s6 = ints_set(s5, 20, 160) in
  let s7 = ints_set(s6, 21, 160) in
  // 2-byte disk ID 'AB' at 22..23
  let s8 = ints_set(s7, 22, 65) in
  let s9 = ints_set(s8, 23, 66) in
  // 0xA0 filler at 24
  let s10 = ints_set(s9, 24, 160) in
  // DOS type '3D' at 25..26
  let s11 = ints_set(s10, 25, 51) in
  let s12 = ints_set(s11, 26, 68) in
  // 0xA0 fillers at 27..28
  let s13 = ints_set(s12, 27, 160) in
  let s14 = ints_set(s13, 28, 160) in
  // Sector 40/1 BAM header at 256..511
  let s15 = ints_set(s14, 256, 40) in
  let s16 = ints_set(s15, 257, 2) in
  let s17 = ints_set(s16, 258, 68) in
  let s18 = ints_set(s17, 259, 187) in
  let s19 = ints_set(s18, 260, 65) in
  let s20 = ints_set(s19, 261, 66) in
  iterate(init_bam_entries_step, 40, s20);

// Check 40 BAM entries at 256 + 16 + i*6 = 272 + i*6: free_count <= 40
// Uses s[7900] = bad_bam_count
fn check_bam_step(s: ints, i: int) -> ints =
  let fc = ints_get(s, 272 + i * 6, 0) in
  let bad = (fc > 40) ? 1 : 0 in
  let prev = ints_get(s, 7900, 0) in
  ints_set(s, 7900, prev + bad);

fn validate_d81(s: ints, tid: int, buf_len: int, has_bam: int, exp: int) -> ints =
  let z0 = ints_set(s, 7900, 0) in
  let z1 = iterate(check_bam_step, 40, z0) in
  let bad_bam = ints_get(z1, 7900, 0) in
  let ok_len = (has_bam == 1) ? ((buf_len >= 512) ? 1 : 0) : ((buf_len >= 256) ? 1 : 0) in
  let ok_nt = (ints_get(z1, 0, 0) == 40) ? 1 : 0 in
  let ok_ns = (ints_get(z1, 1, 0) == 3) ? 1 : 0 in
  let ok_dv = (ints_get(z1, 2, 0) == 68) ? 1 : 0 in
  let ok_rz = (ints_get(z1, 3, 0) == 0) ? 1 : 0 in
  let ok_f0 = (ints_get(z1, 20, 0) == 160) ? 1 : 0 in
  let ok_f1 = (ints_get(z1, 21, 0) == 160) ? 1 : 0 in
  let ok_f2 = (ints_get(z1, 24, 0) == 160) ? 1 : 0 in
  let ok_t0 = (ints_get(z1, 25, 0) == 51) ? 1 : 0 in
  let ok_t1 = (ints_get(z1, 26, 0) == 68) ? 1 : 0 in
  let ok_f3 = (ints_get(z1, 27, 0) == 160) ? 1 : 0 in
  let ok_f4 = (ints_get(z1, 28, 0) == 160) ? 1 : 0 in
  let ok_bdv = (has_bam == 1) ? ((ints_get(z1, 258, 0) == 68) ? 1 : 0) : 1 in
  let ok_bcmp = (has_bam == 1) ? ((ints_get(z1, 259, 0) == 187) ? 1 : 0) : 1 in
  let ok_bfc = (has_bam == 1) ? ((bad_bam == 0) ? 1 : 0) : 1 in
  let ok_a = ok_len + ok_nt + ok_ns + ok_dv + ok_rz in
  let ok_b = ok_f0 + ok_f1 + ok_f2 + ok_t0 + ok_t1 + ok_f3 + ok_f4 in
  let ok_c = ok_bdv + ok_bcmp + ok_bfc in
  let got = ((ok_a + ok_b + ok_c) == 15) ? 1 : 0 in
  ints_set(z1, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 0, 512, 1, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 1, 256, 0, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 2, 768, 1, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 272, 0) in
  validate_d81(s1, 3, 512, 1, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 506, 0) in
  validate_d81(s1, 4, 512, 1, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 386, 20) in
  validate_d81(s1, 5, 512, 1, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 22, 48) in
  let s2 = ints_set(s1, 23, 49) in
  validate_d81(s2, 6, 512, 1, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 4, 160) in
  let s2 = ints_set(s1, 19, 160) in
  validate_d81(s2, 7, 512, 1, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 258, 0) in
  let s2 = ints_set(s1, 259, 0) in
  validate_d81(s2, 8, 256, 0, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 272, 99) in
  validate_d81(s1, 9, 256, 0, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 262, 1) in
  let s2 = ints_set(s1, 263, 1) in
  validate_d81(s2, 10, 512, 1, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 11, 0, 0, 0);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 12, 128, 0, 0);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 13, 255, 0, 0);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  validate_d81(s0, 14, 511, 1, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 0, 39) in
  validate_d81(s1, 15, 512, 1, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 0, 41) in
  validate_d81(s1, 16, 512, 1, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 1, 2) in
  validate_d81(s1, 17, 512, 1, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 1, 4) in
  validate_d81(s1, 18, 512, 1, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 2, 65) in
  validate_d81(s1, 19, 512, 1, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 2, 0) in
  validate_d81(s1, 20, 512, 1, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 3, 1) in
  validate_d81(s1, 21, 512, 1, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 3, 255) in
  validate_d81(s1, 22, 256, 0, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 20, 32) in
  validate_d81(s1, 23, 512, 1, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 20, 0) in
  validate_d81(s1, 24, 512, 1, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 21, 159) in
  validate_d81(s1, 25, 512, 1, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 24, 32) in
  validate_d81(s1, 26, 512, 1, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 24, 0) in
  validate_d81(s1, 27, 512, 1, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 25, 50) in
  validate_d81(s1, 28, 512, 1, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 25, 49) in
  validate_d81(s1, 29, 512, 1, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 26, 65) in
  validate_d81(s1, 30, 512, 1, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 26, 100) in
  validate_d81(s1, 31, 512, 1, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 27, 0) in
  validate_d81(s1, 32, 512, 1, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 28, 32) in
  validate_d81(s1, 33, 512, 1, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 258, 65) in
  validate_d81(s1, 34, 512, 1, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 258, 0) in
  validate_d81(s1, 35, 512, 1, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 259, 186) in
  validate_d81(s1, 36, 512, 1, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 259, 188) in
  validate_d81(s1, 37, 512, 1, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 259, 0) in
  validate_d81(s1, 38, 512, 1, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 272, 41) in
  validate_d81(s1, 39, 512, 1, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 332, 41) in
  validate_d81(s1, 40, 512, 1, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 422, 255) in
  validate_d81(s1, 41, 512, 1, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 506, 41) in
  validate_d81(s1, 42, 512, 1, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_d81(s) in
  let s1 = ints_set(s0, 506, 100) in
  validate_d81(s1, 43, 512, 1, 0);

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
  let w0 = ints_set(z1, 7936, 1144533300) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
