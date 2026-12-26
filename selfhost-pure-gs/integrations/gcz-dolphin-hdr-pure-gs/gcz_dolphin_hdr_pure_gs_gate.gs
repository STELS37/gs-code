// GS-CODE-PURE-GS-GCZ-DOLPHIN-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Dolphin GameCube/Wii .gcz
// 32-byte little-endian compressed disc image header security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..63      : 32-byte .gcz header buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 32)
//                2=ERR_MAGIC (bytes 0..3 != 01 C0 0B B1, LE 0xB10BC001)
//                3=ERR_SUB_TYPE (sub_type not in {0, 1} or bit-31)
//                4=ERR_COMP_SIZE_HI (comp_data_size upper 32 bits != 0)
//                5=ERR_COMP_SIZE_LO (comp_data_size lower 32 bits < 1 or bit-31)
//                6=ERR_DATA_SIZE_HI (data_size upper 32 bits != 0)
//                7=ERR_DATA_SIZE_LO (data_size lower 32 bits < 1 or bit-31)
//                8=ERR_BLOCK_SIZE (not in {4096, 8192, 16384, 32768, 65536, 131072} or bit-31)
//                9=ERR_NUM_BLOCKS (num_blocks < 1 || > 16384 or bit-31)
//                10=ERR_TABLE_BOUNDS (table mode enabled && 32 + num_blocks * 12 > buf_len)
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le32_u31(s:ints, o:int) -> int =
  let b3 = r(s, o + 3) in
  b3 >= 128 ? -1 : (r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + b3 * 16777216);

fn u32_nz(s:ints, o:int) -> int =
  (r(s, o) != 0 || r(s, o + 1) != 0 || r(s, o + 2) != 0 || r(s, o + 3) != 0) ? 1 : 0;

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_32(s:ints) -> ints = iterate(__l_clr_step, 32, s, 0);

fn is_bsize_ok(v:int) -> int =
  (v == 4096 || v == 8192 || v == 16384 || v == 32768 || v == 65536 || v == 131072) ? 1 : 0;

fn __l_parse_fields(s:ints, buf_len:int, check_tbl:int) -> ints =
  let mag_ok = (r(s, 0) == 1 && r(s, 1) == 192 && r(s, 2) == 11 && r(s, 3) == 177) ? 1 : 0 in
  let st = le32_u31(s, 4) in
  let c_hi_nz = u32_nz(s, 12) in
  let c_lo = le32_u31(s, 8) in
  let d_hi_nz = u32_nz(s, 20) in
  let d_lo = le32_u31(s, 16) in
  let bsz = le32_u31(s, 24) in
  let nblk = le32_u31(s, 28) in
  let e = mag_ok == 0 ? 2 :
          ((st != 0 && st != 1) ? 3 :
          (c_hi_nz != 0 ? 4 :
          (c_lo < 1 ? 5 :
          (d_hi_nz != 0 ? 6 :
          (d_lo < 1 ? 7 :
          (is_bsize_ok(bsz) == 0 ? 8 :
          ((nblk < 1 || nblk > 16384) ? 9 :
          ((check_tbl != 0 && 32 + nblk * 12 > buf_len) ? 10 : 0)))))))) in
  w(s, 7800, e);

fn parse_gcz(s:ints, buf_len:int, check_tbl:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 32 ? w(s0, 7800, 1) : __l_parse_fields(s0, buf_len, check_tbl);

fn wr_le32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn wr_le32_val(s:ints, off:int, v:int) -> ints =
  wr_le32_raw(s, off, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 128);

// Baseline valid 32-byte .gcz header
// magic=0xB10BC001, sub_type=0 (GC), comp_size=65536, data_size=131072, block_size=16384, num_blocks=8
fn build_valid_gcz(s:ints) -> ints =
  let s0 = clr_32(s) in
  let s1 = wr_le32_raw(s0, 0, 1, 192, 11, 177) in
  let s2 = wr_le32_val(s1, 4, 0) in
  let s3 = wr_le32_val(s2, 8, 65536) in
  let s4 = wr_le32_val(s3, 16, 131072) in
  let s5 = wr_le32_val(s4, 24, 16384) in
  wr_le32_val(s5, 28, 8);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + magic + sub_type
fn t01(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 32, 0), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 128, 1), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 0, 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 16, 0), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 31, 0), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_gcz(w(build_valid_gcz(s), 0, 0), 32, 0), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_gcz(w(build_valid_gcz(s), 1, 193), 32, 0), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_gcz(w(build_valid_gcz(s), 2, 12), 32, 0), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_gcz(w(build_valid_gcz(s), 3, 176), 32, 0), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 0, 177, 11, 192, 1), 32, 0), 10, 2); // BE rejected
fn t11(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 4, 1), 32, 0), 11, 0); // Wii
fn t12(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 4, 2), 32, 0), 12, 3);
fn t13(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 4, 0, 0, 0, 128), 32, 0), 13, 3);
fn t14(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 12, 1), 32, 0), 14, 4);
fn t15(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 12, 0, 0, 0, 128), 32, 0), 15, 4);

// Group 2 (16..30): comp_data_size / data_size / block_size allowlist
fn t16(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 8, 0), 32, 0), 16, 5);
fn t17(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 8, 1, 0, 0, 128), 32, 0), 17, 5);
fn t18(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 8, 1), 32, 0), 18, 0);
fn t19(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 20, 1), 32, 0), 19, 6);
fn t20(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 20, 0, 0, 0, 128), 32, 0), 20, 6);
fn t21(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 16, 0), 32, 0), 21, 7);
fn t22(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 16, 1, 0, 0, 128), 32, 0), 22, 7);
fn t23(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 16, 1), 32, 0), 23, 0);
fn t24(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 4096), 32, 0), 24, 0);
fn t25(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 8192), 32, 0), 25, 0);
fn t26(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 32768), 32, 0), 26, 0);
fn t27(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 65536), 32, 0), 27, 0);
fn t28(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 131072), 32, 0), 28, 0);
fn t29(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 2048), 32, 0), 29, 8);
fn t30(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 262144), 32, 0), 30, 8);

// Group 3 (31..44): bad block_size + num_blocks + table bounds mode
fn t31(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 12288), 32, 0), 31, 8);
fn t32(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 24, 0), 32, 0), 32, 8);
fn t33(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 24, 0, 16, 0, 128), 32, 0), 33, 8);
fn t34(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 0), 32, 0), 34, 9);
fn t35(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 16385), 32, 0), 35, 9);
fn t36(s:ints) -> ints = check_err(parse_gcz(wr_le32_raw(build_valid_gcz(s), 28, 8, 0, 0, 128), 32, 0), 36, 9);
fn t37(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 1), 32, 0), 37, 0);
fn t38(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 16384), 32, 0), 38, 0);
fn t39(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 127, 1), 39, 10); // 32+8*12=128 > 127
fn t40(s:ints) -> ints = check_err(parse_gcz(build_valid_gcz(s), 32, 1), 40, 10);
fn t41(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 1), 44, 1), 41, 0);
fn t42(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 1), 43, 1), 42, 10);
fn t43(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 16384), 196640, 1), 43, 0); // 32+16384*12
fn t44(s:ints) -> ints = check_err(parse_gcz(wr_le32_val(build_valid_gcz(s), 28, 16384), 196639, 1), 44, 10);

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + ok) in
  (ok == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let gslot = 7936 + (ctx % 256) in
  let ok = r(s, 7943 + start + i) in
  ok == 0 ? w(s, gslot, 0) : s;

fn run_g1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in let s5 = t05(s4) in
  let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in
  let s11 = t11(s10) in let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in t15(s14);

fn run_g2(s:ints) -> ints =
  let s16 = t16(s) in let s17 = t17(s16) in let s18 = t18(s17) in let s19 = t19(s18) in let s20 = t20(s19) in
  let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in let s24 = t24(s23) in let s25 = t25(s24) in
  let s26 = t26(s25) in let s27 = t27(s26) in let s28 = t28(s27) in let s29 = t29(s28) in t30(s29);

fn run_g3(s:ints) -> ints =
  let s31 = t31(s) in let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in let s35 = t35(s34) in
  let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in let s40 = t40(s39) in
  let s41 = t41(s40) in let s42 = t42(s41) in let s43 = t43(s42) in t44(s43);

fn finalize(s:ints) -> ints =
  let a1 = w(s, 7937, 0) in
  let a2 = w(a1, 7938, 44) in
  let a3 = w(a2, 7939, 0) in
  let a4 = w(a3, 7940, 1) in
  let a5 = w(a4, 7941, 1) in
  let a6 = w(a5, 7942, 1) in
  let a7 = w(a6, 7943, 1195596360) in
  let b1 = iterate(__l_sum_passed, 44, a7, 0) in
  let b2 = iterate(__l_sum_g, 15, b1, 1 * 256 + 4) in
  let b3 = iterate(__l_sum_g, 15, b2, 16 * 256 + 5) in
  let b4 = iterate(__l_sum_g, 14, b3, 31 * 256 + 6) in
  let overall = (r(b4, 7937) == 44 && r(b4, 7940) == 1 && r(b4, 7941) == 1 && r(b4, 7942) == 1) ? 1 : 0 in
  w(b4, 7936, overall);

fn main(s:ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  finalize(s3);
