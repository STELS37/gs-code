// IBM OS/2 IPF .INF/.HLP "HSP" 107-byte Header Validator (Pure-GS zero-libc)
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts, no reserved keyword 'record'.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn rd_u16_le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn rd_u32_u31(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  b3 >= 128 ? -1 : (r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216);

fn wr_u16_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, v % 256) in
  w(s1, off + 1, (v / 256) % 256);

fn wr_u32_le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn __l_clr(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_128(s:ints) -> ints = iterate(__l_clr, 128, s, 0);

// Valid flags mask: 0x01 | 0x10 | 0x20 = 0x31 = 49
fn flags_bad(f:int) -> int =
  let b1 = (f / 2) % 2 in
  let b2 = (f / 4) % 2 in
  let b3 = (f / 8) % 2 in
  let b6 = (f / 64) % 2 in
  let b7 = (f / 128) % 2 in
  (b1 + b2 + b3 + b6 + b7) != 0 ? 1 : 0;

// Scratch:
// 7800 = err_code
// 7801 = title_seen_nul
// 7802 = title_len
// 7803 = title_err

fn __l_title_step(s:ints, i:int, ctx:int) -> ints =
  r(s, 7803) != 0 ? s :
  let b = r(s, 59 + i) in
  let seen = r(s, 7801) in
  seen != 0 ? (b != 0 ? w(s, 7803, 14) : s) :
  b == 0 ? (i == 0 ? w(s, 7803, 12) : w(s, 7801, 1)) :
  (b < 32 || b > 126) ? w(s, 7803, 13) : w(s, 7802, r(s, 7802) + 1);

fn parse_title(s:ints) -> ints =
  let s1 = w(s, 7801, 0) in
  let s2 = w(s1, 7802, 0) in
  let s3 = w(s2, 7803, 0) in
  let s4 = iterate(__l_title_step, 48, s3, 0) in
  let te = r(s4, 7803) in
  te != 0 ? w(s4, 7800, te) :
  (r(s4, 7802) == 0 ? w(s4, 7800, 12) : s4);

fn parse_fields(s:ints, buf_len:int) -> ints =
  let flags = r(s, 3) in
  let hdrsz = r(s, 4) in
  let ver = r(s, 5) in
  let ntoc = rd_u16_le(s, 6) in
  let tocstart = rd_u32_u31(s, 8) in
  let toclen = rd_u32_u31(s, 12) in
  let ndict = rd_u16_le(s, 16) in
  let dictstart = rd_u32_u31(s, 18) in
  let e = flags_bad(flags) != 0 ? 3 :
          ((hdrsz < 107 || hdrsz > buf_len) ? 4 :
          ((ver < 1 || ver > 3) ? 5 :
          (ntoc == 0 ? 6 :
          ((tocstart < 0 || toclen < 0) ? 7 :
          ((tocstart < hdrsz || tocstart > buf_len || toclen > buf_len - tocstart) ? 8 :
          (ndict == 0 ? 9 :
          (dictstart < 0 ? 10 :
          ((dictstart < hdrsz || dictstart > buf_len || ndict > buf_len - dictstart) ? 11 : 0)))))))) in
  e != 0 ? w(s, 7800, e) : parse_title(s);

fn parse_magic(s:ints, buf_len:int) -> ints =
  (r(s, 0) != 72 || r(s, 1) != 83 || r(s, 2) != 80) ? w(s, 7800, 2) : parse_fields(s, buf_len);

fn parse_inf(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 107 ? w(s0, 7800, 1) : parse_magic(s0, buf_len);

// Test builder
fn put_title(s:ints) -> ints =
  // "OS/2 INF" at 59..66
  let s1 = w(s, 59, 79) in let s2 = w(s1, 60, 83) in let s3 = w(s2, 61, 47) in
  let s4 = w(s3, 62, 50) in let s5 = w(s4, 63, 32) in let s6 = w(s5, 64, 73) in
  let s7 = w(s6, 65, 78) in w(s7, 66, 70);

fn build_valid_inf(s:ints) -> ints =
  let s0 = clr_128(s) in
  let s1 = w(s0, 0, 72) in
  let s2 = w(s1, 1, 83) in
  let s3 = w(s2, 2, 80) in
  let s4 = w(s3, 3, 1) in
  let s5 = w(s4, 4, 107) in
  let s6 = w(s5, 5, 2) in
  let s7 = wr_u16_le(s6, 6, 4) in
  let s8 = wr_u32_le(s7, 8, 128, 0, 0, 0) in
  let s9 = wr_u32_le(s8, 12, 64, 0, 0, 0) in
  let s10 = wr_u16_le(s9, 16, 8) in
  let s11 = wr_u32_le(s10, 18, 200, 0, 0, 0) in
  put_title(s11);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints = rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);
fn check_ok(s:ints, tid:int) -> ints = rec_test(s, tid, r(s, 7800) == 0 ? 1 : 0);

// Group 1 (1..15): framing, magic, flags, hdrsize, version
fn t01(s:ints) -> ints = check_ok(parse_inf(build_valid_inf(s), 512), 1);
fn t02(s:ints) -> ints = check_ok(parse_inf(build_valid_inf(s), 208), 2);
fn t03(s:ints) -> ints = check_err(parse_inf(build_valid_inf(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_inf(build_valid_inf(s), 64), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_inf(build_valid_inf(s), 106), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 0, 65), 512), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 1, 84), 512), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 2, 81), 512), 8, 2);
fn t09(s:ints) -> ints = check_ok(parse_inf(w(build_valid_inf(s), 3, 0), 512), 9);
fn t10(s:ints) -> ints = check_ok(parse_inf(w(build_valid_inf(s), 3, 49), 512), 10);
fn t11(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 3, 2), 512), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 3, 8), 512), 12, 3);
fn t13(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 3, 128), 512), 13, 3);
fn t14(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 4, 106), 512), 14, 4);
fn t15(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 4, 0), 512), 15, 4);

// Group 2 (16..30): version, ntoc, tocstart, toclen, ndict
fn t16(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 4, 255), 208), 16, 4);
fn t17(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 5, 0), 512), 17, 5);
fn t18(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 5, 4), 512), 18, 5);
fn t19(s:ints) -> ints = check_ok(parse_inf(w(build_valid_inf(s), 5, 1), 512), 19);
fn t20(s:ints) -> ints = check_ok(parse_inf(w(build_valid_inf(s), 5, 3), 512), 20);
fn t21(s:ints) -> ints = check_err(parse_inf(wr_u16_le(build_valid_inf(s), 6, 0), 512), 21, 6);
fn t22(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 8, 0, 0, 0, 128), 512), 22, 7);
fn t23(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 12, 0, 0, 0, 128), 512), 23, 7);
fn t24(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 8, 100, 0, 0, 0), 512), 24, 8);
fn t25(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 8, 0, 4, 0, 0), 512), 25, 8);
fn t26(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 12, 0, 2, 0, 0), 512), 26, 8);
fn t27(s:ints) -> ints = check_ok(parse_inf(wr_u32_le(wr_u32_le(build_valid_inf(s), 8, 107, 0, 0, 0), 12, 0, 0, 0, 0), 512), 27);
fn t28(s:ints) -> ints = check_err(parse_inf(wr_u16_le(build_valid_inf(s), 16, 0), 512), 28, 9);
fn t29(s:ints) -> ints = check_ok(parse_inf(wr_u16_le(build_valid_inf(s), 16, 1), 512), 29);
fn t30(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 18, 0, 0, 0, 128), 512), 30, 10);

// Group 3 (31..44): dictstart bounds & 48-byte title validation
fn t31(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 18, 106, 0, 0, 0), 512), 31, 11);
fn t32(s:ints) -> ints = check_err(parse_inf(wr_u32_le(build_valid_inf(s), 18, 0, 3, 0, 0), 512), 32, 11);
fn t33(s:ints) -> ints = check_err(parse_inf(wr_u32_le(wr_u16_le(build_valid_inf(s), 16, 20), 18, 200, 0, 0, 0), 210), 33, 11);
fn t34(s:ints) -> ints = check_ok(parse_inf(wr_u32_le(build_valid_inf(s), 18, 107, 0, 0, 0), 512), 34);
fn t35(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 59, 0), 512), 35, 12);
fn t36(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 60, 7), 512), 36, 13);
fn t37(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 62, 127), 512), 37, 13);
fn t38(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 63, 200), 512), 38, 13);
fn t39(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 70, 65), 512), 39, 14);
fn t40(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 106, 1), 512), 40, 14);
fn t41(s:ints) -> ints = check_ok(parse_inf(w(build_valid_inf(s), 3, 16), 512), 41);
fn t42(s:ints) -> ints = check_ok(parse_inf(w(build_valid_inf(s), 3, 32), 512), 42);
fn t43(s:ints) -> ints = check_err(parse_inf(w(build_valid_inf(s), 3, 64), 512), 43, 3);
fn t44(s:ints) -> ints = check_ok(parse_inf(build_valid_inf(s), 1024), 44);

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
  let a7 = w(a6, 7943, 1213419569) in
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
