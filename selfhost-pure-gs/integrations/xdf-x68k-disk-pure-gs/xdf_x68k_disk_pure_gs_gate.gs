// xdf_x68k_disk_pure_gs_gate.gs
// Pure-GS zero-libc Sharp X68000 .xdf Human68k FAT12 BPB boot-sector validator.
// Strict linear s:ints, flat iterate, no bit-31 signed i32 shifts, no nested ternaries.
// Summary at s[7936..7943]; per-test pass flags at s[7944..7987].

fn put_be16(s: ints, off: int, v: int) -> ints =
  let b1 = v % 256 in
  let b0 = (v / 256) % 256 in
  let s1 = ints_set(s, off, b0) in
  ints_set(s1, off + 1, b1);

fn zero_step(s: ints, i: int) -> ints =
  ints_set(s, i, 0);

fn init_valid_xdf(s: ints) -> ints =
  let s0 = iterate(zero_step, 512, s) in
  // Jump byte: M68k BRA.S (0x60 = 96)
  let s1 = ints_set(s0, 0, 96) in
  let s2 = ints_set(s1, 1, 28) in
  // 8-byte OEM string 'Human68k' at 3..10
  let s3 = ints_set(s2, 3, 72) in
  let s4 = ints_set(s3, 4, 117) in
  let s5 = ints_set(s4, 5, 109) in
  let s6 = ints_set(s5, 6, 97) in
  let s7 = ints_set(s6, 7, 110) in
  let s8 = ints_set(s7, 8, 54) in
  let s9 = ints_set(s8, 9, 56) in
  let s10 = ints_set(s9, 10, 107) in
  // bytes_per_sector (18..19) = 1024
  let s11 = put_be16(s10, 18, 1024) in
  // sectors_per_cluster (20) = 1
  let s12 = ints_set(s11, 20, 1) in
  // reserved_sectors (21..22) = 1
  let s13 = put_be16(s12, 21, 1) in
  // num_fats (23) = 2
  let s14 = ints_set(s13, 23, 2) in
  // root_entries (24..25) = 192
  let s15 = put_be16(s14, 24, 192) in
  // total_sectors (26..27) = 1232 (77*2*8)
  let s16 = put_be16(s15, 26, 1232) in
  // media_desc (28) = 0xFE (254)
  let s17 = ints_set(s16, 28, 254) in
  // sectors_per_fat (29..30) = 2
  put_be16(s17, 29, 2);

// Check 8-byte OEM string at 3..10 printable ASCII (32..126)
fn check_oem_step(s: ints, i: int) -> ints =
  let ch = ints_get(s, 3 + i, 0) in
  let ok = ((ch >= 32 ? 1 : 0) + (ch <= 126 ? 1 : 0)) == 2 ? 1 : 0 in
  let prev = ints_get(s, 7900, 0) in
  ints_set(s, 7900, prev + ok);

fn validate_xdf(s: ints, tid: int, buf_len: int, exp: int) -> ints =
  let z0 = ints_set(s, 7900, 0) in
  let z1 = iterate(check_oem_step, 8, z0) in
  let oem_ok_cnt = ints_get(z1, 7900, 0) in
  let ok_len = (buf_len >= 512) ? 1 : 0 in
  let j0 = ints_get(z1, 0, 0) in
  let ok_jmp = (((j0 == 96 ? 1 : 0) + (j0 == 235 ? 1 : 0) + (j0 == 233 ? 1 : 0)) == 1) ? 1 : 0 in
  let ok_oem = (oem_ok_cnt == 8) ? 1 : 0 in
  let bps = ints_get(z1, 18, 0) * 256 + ints_get(z1, 19, 0) in
  let ok_bps = (((bps == 1024 ? 1 : 0) + (bps == 512 ? 1 : 0)) == 1) ? 1 : 0 in
  let spc = ints_get(z1, 20, 0) in
  let ok_spc = (((spc == 1 ? 1 : 0) + (spc == 2 ? 1 : 0) + (spc == 4 ? 1 : 0) + (spc == 8 ? 1 : 0)) == 1) ? 1 : 0 in
  let rsv = ints_get(z1, 21, 0) * 256 + ints_get(z1, 22, 0) in
  let ok_rsv = (rsv >= 1) ? 1 : 0 in
  let nfat = ints_get(z1, 23, 0) in
  let ok_nfat = (((nfat == 1 ? 1 : 0) + (nfat == 2 ? 1 : 0)) == 1) ? 1 : 0 in
  let rent = ints_get(z1, 24, 0) * 256 + ints_get(z1, 25, 0) in
  let ok_rent = (((rent >= 16 ? 1 : 0) + (rent <= 512 ? 1 : 0)) == 2) ? 1 : 0 in
  let tsec = ints_get(z1, 26, 0) * 256 + ints_get(z1, 27, 0) in
  let ok_tsec = (((tsec >= 1 ? 1 : 0) + (tsec <= 2464 ? 1 : 0)) == 2) ? 1 : 0 in
  let md = ints_get(z1, 28, 0) in
  let ok_md = (((md == 254 ? 1 : 0) + (md == 249 ? 1 : 0) + (md == 240 ? 1 : 0) + (md == 248 ? 1 : 0)) == 1) ? 1 : 0 in
  let spf = ints_get(z1, 29, 0) * 256 + ints_get(z1, 30, 0) in
  let ok_spf = (spf >= 1) ? 1 : 0 in
  let ok_a = ok_len + ok_jmp + ok_oem + ok_bps + ok_spc + ok_rsv in
  let ok_b = ok_nfat + ok_rent + ok_tsec + ok_md + ok_spf in
  let got = ((ok_a + ok_b) == 11) ? 1 : 0 in
  ints_set(z1, 7944 + tid, (got == exp) ? 1 : 0);

fn run_t00(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  validate_xdf(s0, 0, 512, 1);

fn run_t01(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  validate_xdf(s0, 1, 1024, 1);

fn run_t02(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 0, 235) in
  validate_xdf(s1, 2, 512, 1);

fn run_t03(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 0, 233) in
  validate_xdf(s1, 3, 512, 1);

fn run_t04(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 18, 512) in
  validate_xdf(s1, 4, 512, 1);

fn run_t05(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 20, 2) in
  validate_xdf(s1, 5, 512, 1);

fn run_t06(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 20, 4) in
  validate_xdf(s1, 6, 512, 1);

fn run_t07(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 20, 8) in
  validate_xdf(s1, 7, 512, 1);

fn run_t08(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 23, 1) in
  validate_xdf(s1, 8, 512, 1);

fn run_t09(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 24, 16) in
  validate_xdf(s1, 9, 512, 1);

fn run_t10(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 24, 512) in
  validate_xdf(s1, 10, 512, 1);

fn run_t11(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 26, 2464) in
  validate_xdf(s1, 11, 512, 1);

fn run_t12(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 28, 249) in
  validate_xdf(s1, 12, 512, 1);

fn run_t13(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 28, 240) in
  validate_xdf(s1, 13, 512, 1);

fn run_t14(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  validate_xdf(s0, 14, 0, 0);

fn run_t15(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  validate_xdf(s0, 15, 32, 0);

fn run_t16(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  validate_xdf(s0, 16, 256, 0);

fn run_t17(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  validate_xdf(s0, 17, 511, 0);

fn run_t18(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 0, 0) in
  validate_xdf(s1, 18, 512, 0);

fn run_t19(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 0, 95) in
  validate_xdf(s1, 19, 512, 0);

fn run_t20(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 0, 234) in
  validate_xdf(s1, 20, 512, 0);

fn run_t21(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 0, 255) in
  validate_xdf(s1, 21, 512, 0);

fn run_t22(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 3, 0) in
  validate_xdf(s1, 22, 512, 0);

fn run_t23(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 6, 31) in
  validate_xdf(s1, 23, 512, 0);

fn run_t24(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 10, 127) in
  validate_xdf(s1, 24, 512, 0);

fn run_t25(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 10, 200) in
  validate_xdf(s1, 25, 512, 0);

fn run_t26(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 18, 0) in
  validate_xdf(s1, 26, 512, 0);

fn run_t27(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 18, 256) in
  validate_xdf(s1, 27, 512, 0);

fn run_t28(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 18, 2048) in
  validate_xdf(s1, 28, 512, 0);

fn run_t29(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 20, 0) in
  validate_xdf(s1, 29, 512, 0);

fn run_t30(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 20, 3) in
  validate_xdf(s1, 30, 512, 0);

fn run_t31(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 20, 16) in
  validate_xdf(s1, 31, 512, 0);

fn run_t32(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 21, 0) in
  validate_xdf(s1, 32, 512, 0);

fn run_t33(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 23, 0) in
  validate_xdf(s1, 33, 512, 0);

fn run_t34(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 23, 3) in
  validate_xdf(s1, 34, 512, 0);

fn run_t35(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 24, 0) in
  validate_xdf(s1, 35, 512, 0);

fn run_t36(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 24, 15) in
  validate_xdf(s1, 36, 512, 0);

fn run_t37(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 24, 513) in
  validate_xdf(s1, 37, 512, 0);

fn run_t38(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 26, 0) in
  validate_xdf(s1, 38, 512, 0);

fn run_t39(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 26, 2465) in
  validate_xdf(s1, 39, 512, 0);

fn run_t40(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 28, 0) in
  validate_xdf(s1, 40, 512, 0);

fn run_t41(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 28, 255) in
  validate_xdf(s1, 41, 512, 0);

fn run_t42(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = ints_set(s0, 28, 253) in
  validate_xdf(s1, 42, 512, 0);

fn run_t43(s: ints) -> ints =
  let s0 = init_valid_xdf(s) in
  let s1 = put_be16(s0, 29, 0) in
  validate_xdf(s1, 43, 512, 0);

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
  let w0 = ints_set(z1, 7936, 1480870708) in
  let w1 = ints_set(w0, 7937, overall) in
  let w2 = ints_set(w1, 7939, 44) in
  let w3 = ints_set(w2, 7940, 1) in
  let w4 = ints_set(w3, 7941, 1) in
  let w5 = ints_set(w4, 7942, 1) in
  ints_set(w5, 7943, 1);
