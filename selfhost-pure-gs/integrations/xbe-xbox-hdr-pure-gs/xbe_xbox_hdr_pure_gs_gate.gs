// xbe_xbox_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Original Xbox (.xbe) 376-byte executable image header validator.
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

fn zero_hdr_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

fn fill_sig_step(s: ints, i: int) -> ints =
  ints_set(s, 4 + i, (i * 37 + 17) % 256);

fn init_valid_xbe(s: ints) -> ints =
  let s0 = iterate(zero_hdr_step, 384, s) in
  let s1 = ints_set(s0, 0, 88) in
  let s2 = ints_set(s1, 1, 66) in
  let s3 = ints_set(s2, 2, 69) in
  let s4 = ints_set(s3, 3, 72) in
  let s5 = iterate(fill_sig_step, 256, s4) in
  let s6 = put_le32(s5, 260, 65536) in
  let s7 = put_le32(s6, 264, 4096) in
  let s8 = put_le32(s7, 268, 65536) in
  let s9 = put_le32(s8, 272, 376) in
  let s10 = put_le32(s9, 276, 1006637620) in
  let s11 = put_le32(s10, 280, 65912) in
  let s12 = put_le32(s11, 284, 4) in
  let s13 = put_le32(s12, 288, 66560) in
  let s14 = put_le32(s13, 292, 1) in
  let s15 = put_le32(s14, 296, 69632) in
  let s16 = put_le32(s15, 316, 65536) in
  put_le32(s16, 320, 65536);

fn validate_xbe(s: ints, tid: int, len: int, exp: int) -> ints =
  let ok_len = (len >= 376) ? 1 : 0 in
  let ok_m0 = (ints_get(s, 0, 0) == 88) ? 1 : 0 in
  let ok_m1 = (ints_get(s, 1, 0) == 66) ? 1 : 0 in
  let ok_m2 = (ints_get(s, 2, 0) == 69) ? 1 : 0 in
  let ok_m3 = (ints_get(s, 3, 0) == 72) ? 1 : 0 in
  let ba0 = ints_get(s, 260, 0) in
  let ba1 = ints_get(s, 261, 0) in
  let ba2 = ints_get(s, 262, 0) in
  let ba3 = ints_get(s, 263, 0) in
  let ba_hi = (ba3 >= 128) ? 1 : 0 in
  let ba3m = (ba3 >= 128) ? (ba3 - 128) : ba3 in
  let ba_lo = ba0 + ba1 * 256 + ba2 * 65536 + ba3m * 16777216 in
  let ok_ba_hi = (ba_hi == 0) ? 1 : 0 in
  let ok_ba_nz = (ba_lo > 0) ? 1 : 0 in
  let ok_ba_al = ((ba_lo % 4096) == 0) ? 1 : 0 in
  let soh0 = ints_get(s, 264, 0) in
  let soh1 = ints_get(s, 265, 0) in
  let soh2 = ints_get(s, 266, 0) in
  let soh3 = ints_get(s, 267, 0) in
  let soh_hi = (soh3 >= 128) ? 1 : 0 in
  let soh3m = (soh3 >= 128) ? (soh3 - 128) : soh3 in
  let soh_lo = soh0 + soh1 * 256 + soh2 * 65536 + soh3m * 16777216 in
  let ok_soh_hi = (soh_hi == 0) ? 1 : 0 in
  let ok_soh_min = (soh_lo >= 376) ? 1 : 0 in
  let soi0 = ints_get(s, 268, 0) in
  let soi1 = ints_get(s, 269, 0) in
  let soi2 = ints_get(s, 270, 0) in
  let soi3 = ints_get(s, 271, 0) in
  let soi_hi = (soi3 >= 128) ? 1 : 0 in
  let soi3m = (soi3 >= 128) ? (soi3 - 128) : soi3 in
  let soi_lo = soi0 + soi1 * 256 + soi2 * 65536 + soi3m * 16777216 in
  let ok_soi_hi = (soi_hi == 0) ? 1 : 0 in
  let ok_soi_ge = (soi_lo >= soh_lo) ? 1 : 0 in
  let sih0 = ints_get(s, 272, 0) in
  let sih1 = ints_get(s, 273, 0) in
  let sih2 = ints_get(s, 274, 0) in
  let sih3 = ints_get(s, 275, 0) in
  let sih_hi = (sih3 >= 128) ? 1 : 0 in
  let sih3m = (sih3 >= 128) ? (sih3 - 128) : sih3 in
  let sih_lo = sih0 + sih1 * 256 + sih2 * 65536 + sih3m * 16777216 in
  let ok_sih_hi = (sih_hi == 0) ? 1 : 0 in
  let ok_sih_min = (sih_lo >= 376) ? 1 : 0 in
  let ok_sih_le = (sih_lo <= soh_lo) ? 1 : 0 in
  let ns0 = ints_get(s, 284, 0) in
  let ns1 = ints_get(s, 285, 0) in
  let ns2 = ints_get(s, 286, 0) in
  let ns3 = ints_get(s, 287, 0) in
  let ns_hi = (ns3 >= 128) ? 1 : 0 in
  let ns3m = (ns3 >= 128) ? (ns3 - 128) : ns3 in
  let ns_lo = ns0 + ns1 * 256 + ns2 * 65536 + ns3m * 16777216 in
  let ok_ns_hi = (ns_hi == 0) ? 1 : 0 in
  let ok_ns_min = (ns_lo >= 1) ? 1 : 0 in
  let ok_ns_max = (ns_lo <= 64) ? 1 : 0 in
  let if3 = ints_get(s, 295, 0) in
  let ok_if_hi = (if3 < 128) ? 1 : 0 in
  let ok_a = ok_len + ok_m0 + ok_m1 + ok_m2 + ok_m3 in
  let ok_b = ok_ba_hi + ok_ba_nz + ok_ba_al + ok_soh_hi + ok_soh_min in
  let ok_c = ok_soi_hi + ok_soi_ge + ok_sih_hi + ok_sih_min + ok_sih_le in
  let ok_d = ok_ns_hi + ok_ns_min + ok_ns_max + ok_if_hi in
  let ok_sum = ok_a + ok_b + ok_c + ok_d in
  let got = (ok_sum == 19) ? 1 : 0 in
  ints_set(s, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 0, 376, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 1, 4096, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 4096) in
  validate_xbe(s1, 2, 376, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 1048576) in
  validate_xbe(s1, 3, 376, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 268435456) in
  validate_xbe(s1, 4, 376, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 264, 376) in
  let s2 = put_le32(s1, 268, 376) in
  let s3 = put_le32(s2, 272, 376) in
  validate_xbe(s3, 5, 376, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 264, 16384) in
  let s2 = put_le32(s1, 268, 16384) in
  let s3 = put_le32(s2, 272, 512) in
  validate_xbe(s3, 6, 376, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 284, 1) in
  validate_xbe(s1, 7, 376, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 284, 64) in
  validate_xbe(s1, 8, 376, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 292, 0) in
  validate_xbe(s1, 9, 376, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 292, 15) in
  validate_xbe(s1, 10, 376, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 276, 0) in
  validate_xbe(s1, 11, 376, 1);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 276, 2000000000) in
  validate_xbe(s1, 12, 376, 1);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 276, 255, 255, 255, 255) in
  validate_xbe(s1, 13, 376, 1);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 14, 0, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 15, 4, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 16, 260, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 17, 375, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  validate_xbe(s0, 18, 100, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = ints_set(s0, 0, 89) in
  validate_xbe(s1, 19, 376, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = ints_set(s0, 1, 67) in
  validate_xbe(s1, 20, 376, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = ints_set(s0, 2, 70) in
  validate_xbe(s1, 21, 376, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = ints_set(s0, 3, 73) in
  validate_xbe(s1, 22, 376, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = ints_set(s0, 0, 120) in
  validate_xbe(s1, 23, 376, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = ints_set(s0, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  validate_xbe(s4, 24, 376, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 0) in
  validate_xbe(s1, 25, 376, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 65537) in
  validate_xbe(s1, 26, 376, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 65538) in
  validate_xbe(s1, 27, 376, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 260, 67584) in
  validate_xbe(s1, 28, 376, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 260, 0, 0, 0, 128) in
  validate_xbe(s1, 29, 376, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 264, 0) in
  validate_xbe(s1, 30, 376, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 264, 375) in
  validate_xbe(s1, 31, 376, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 264, 131072) in
  validate_xbe(s1, 32, 376, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 264, 0, 16, 0, 128) in
  validate_xbe(s1, 33, 376, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 268, 0) in
  validate_xbe(s1, 34, 376, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 268, 4095) in
  validate_xbe(s1, 35, 376, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 268, 0, 0, 1, 128) in
  validate_xbe(s1, 36, 376, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 272, 375) in
  validate_xbe(s1, 37, 376, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 272, 4097) in
  validate_xbe(s1, 38, 376, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 272, 120, 1, 0, 128) in
  validate_xbe(s1, 39, 376, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 284, 0) in
  validate_xbe(s1, 40, 376, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32(s0, 284, 65) in
  validate_xbe(s1, 41, 376, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 284, 4, 0, 0, 128) in
  validate_xbe(s1, 42, 376, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_xbe(s) in
  let s1 = put_le32_raw(s0, 292, 1, 0, 0, 128) in
  validate_xbe(s1, 43, 376, 0);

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
  let w0 = ints_set(z1, 7936, 1480738100) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
