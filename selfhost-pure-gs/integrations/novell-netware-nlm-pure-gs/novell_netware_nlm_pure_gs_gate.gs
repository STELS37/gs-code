// Novell NetWare Loadable Module (.NLM) 128-byte Header Validator (Pure-GS zero-libc)
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts, no reserved keyword 'record'.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn rd_u32_u31(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  b3 >= 128 ? -1 : (r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216);

fn wr_u32_le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn __l_clr(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_128(s:ints) -> ints = iterate(__l_clr, 128, s, 0);

// Exact 24-byte signature: "NetWare Loadable Module\x1A"
fn sig_byte(i:int) -> int =
  i == 0 ? 78 : i == 1 ? 101 : i == 2 ? 116 : i == 3 ? 87 :
  i == 4 ? 97 : i == 5 ? 114 : i == 6 ? 101 : i == 7 ? 32 :
  i == 8 ? 76 : i == 9 ? 111 : i == 10 ? 97 : i == 11 ? 100 :
  i == 12 ? 97 : i == 13 ? 98 : i == 14 ? 108 : i == 15 ? 101 :
  i == 16 ? 32 : i == 17 ? 77 : i == 18 ? 111 : i == 19 ? 100 :
  i == 20 ? 117 : i == 21 ? 108 : i == 22 ? 101 : 26;

fn __l_chk_sig(s:ints, i:int, ctx:int) -> ints =
  r(s, 7800) != 0 ? s :
  (r(s, i) != sig_byte(i) ? w(s, 7800, 2) : s);

fn __l_chk_name(s:ints, i:int, nlen:int) -> ints =
  r(s, 7800) != 0 ? s :
  i >= nlen ? s :
  let b = r(s, 29 + i) in
  (b < 32 || b > 126) ? w(s, 7800, 5) : s;

fn span_bad(off:int, len:int, buf_len:int) -> int =
  len == 0 ? 0 :
  (off < 128 || off > buf_len || len > buf_len - off) ? 1 : 0;

fn parse_sections(s:ints, buf_len:int) -> ints =
  let coff = rd_u32_u31(s, 42) in
  let clen = rd_u32_u31(s, 46) in
  let doff = rd_u32_u31(s, 50) in
  let dlen = rd_u32_u31(s, 54) in
  let bss  = rd_u32_u31(s, 58) in
  let xoff = rd_u32_u31(s, 62) in
  let xlen = rd_u32_u31(s, 66) in
  let e = (coff < 0 || clen < 0) ? 6 :
          (span_bad(coff, clen, buf_len) != 0 ? 7 :
          ((doff < 0 || dlen < 0) ? 8 :
          (span_bad(doff, dlen, buf_len) != 0 ? 9 :
          ((bss < 0 || bss > 16777216) ? 10 :
          ((xoff < 0 || xlen < 0) ? 11 :
          (span_bad(xoff, xlen, buf_len) != 0 ? 12 : 0)))))) in
  e != 0 ? w(s, 7800, e) : s;

fn parse_name(s:ints, buf_len:int) -> ints =
  let nlen = r(s, 28) in
  (nlen == 0 || nlen > 13) ? w(s, 7800, 4) :
  let s1 = iterate(__l_chk_name, 13, s, nlen) in
  r(s1, 7800) != 0 ? s1 : parse_sections(s1, buf_len);

fn parse_version(s:ints, buf_len:int) -> ints =
  let ver = rd_u32_u31(s, 24) in
  (ver < 1 || ver > 6) ? w(s, 7800, 3) : parse_name(s, buf_len);

fn parse_sig(s:ints, buf_len:int) -> ints =
  let s1 = iterate(__l_chk_sig, 24, s, 0) in
  r(s1, 7800) != 0 ? s1 : parse_version(s1, buf_len);

fn parse_nlm(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 128 ? w(s0, 7800, 1) : parse_sig(s0, buf_len);

// Test builder
fn __l_put_sig(s:ints, i:int, ctx:int) -> ints = w(s, i, sig_byte(i));

fn put_mod_name(s:ints) -> ints =
  // len=6, "TEST64"
  let s0 = w(s, 28, 6) in
  let s1 = w(s0, 29, 84) in let s2 = w(s1, 30, 69) in let s3 = w(s2, 31, 83) in
  let s4 = w(s3, 32, 84) in let s5 = w(s4, 33, 54) in w(s5, 34, 52);

fn build_valid_nlm(s:ints) -> ints =
  let s0 = clr_128(s) in
  let s1 = iterate(__l_put_sig, 24, s0, 0) in
  let s2 = wr_u32_le(s1, 24, 4, 0, 0, 0) in
  let s3 = put_mod_name(s2) in
  let s4 = wr_u32_le(s3, 42, 128, 0, 0, 0) in
  let s5 = wr_u32_le(s4, 46, 0, 2, 0, 0) in
  let s6 = wr_u32_le(s5, 50, 128, 2, 0, 0) in
  let s7 = wr_u32_le(s6, 54, 0, 1, 0, 0) in
  let s8 = wr_u32_le(s7, 58, 0, 4, 0, 0) in
  let s9 = wr_u32_le(s8, 62, 128, 3, 0, 0) in
  wr_u32_le(s9, 66, 64, 0, 0, 0);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints = rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);
fn check_ok(s:ints, tid:int) -> ints = rec_test(s, tid, r(s, 7800) == 0 ? 1 : 0);

// Group 1 (1..15): framing, signature, version
fn t01(s:ints) -> ints = check_ok(parse_nlm(build_valid_nlm(s), 1024), 1);
fn t02(s:ints) -> ints = check_ok(parse_nlm(build_valid_nlm(s), 960), 2);
fn t03(s:ints) -> ints = check_err(parse_nlm(build_valid_nlm(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_nlm(build_valid_nlm(s), 64), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_nlm(build_valid_nlm(s), 127), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 0, 77), 1024), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 7, 95), 1024), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 22, 102), 1024), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 23, 0), 1024), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 23, 27), 1024), 10, 2);
fn t11(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 24, 0, 0, 0, 0), 1024), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 24, 7, 0, 0, 0), 1024), 12, 3);
fn t13(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 24, 4, 0, 0, 128), 1024), 13, 3);
fn t14(s:ints) -> ints = check_ok(parse_nlm(wr_u32_le(build_valid_nlm(s), 24, 1, 0, 0, 0), 1024), 14);
fn t15(s:ints) -> ints = check_ok(parse_nlm(wr_u32_le(build_valid_nlm(s), 24, 6, 0, 0, 0), 1024), 15);

// Group 2 (16..30): module name & code/data overflow/bounds
fn t16(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 28, 0), 1024), 16, 4);
fn t17(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 28, 14), 1024), 17, 4);
fn t18(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 28, 255), 1024), 18, 4);
fn t19(s:ints) -> ints = check_ok(parse_nlm(w(build_valid_nlm(s), 28, 1), 1024), 19);
fn t20(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 29, 0), 1024), 20, 5);
fn t21(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 31, 7), 1024), 21, 5);
fn t22(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 34, 127), 1024), 22, 5);
fn t23(s:ints) -> ints = check_err(parse_nlm(w(build_valid_nlm(s), 30, 200), 1024), 23, 5);
fn t24(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 42, 0, 0, 0, 128), 1024), 24, 6);
fn t25(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 46, 0, 0, 0, 128), 1024), 25, 6);
fn t26(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 42, 64, 0, 0, 0), 1024), 26, 7);
fn t27(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 42, 127, 0, 0, 0), 1024), 27, 7);
fn t28(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 46, 0, 4, 0, 0), 1024), 28, 7);
fn t29(s:ints) -> ints = check_ok(parse_nlm(wr_u32_le(wr_u32_le(build_valid_nlm(s), 42, 0, 0, 0, 0), 46, 0, 0, 0, 0), 1024), 29);
fn t30(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 50, 0, 0, 0, 128), 1024), 30, 8);

// Group 3 (31..44): data/bss/custom bounds & overflow
fn t31(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 54, 0, 0, 0, 128), 1024), 31, 8);
fn t32(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 50, 100, 0, 0, 0), 1024), 32, 9);
fn t33(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 54, 0, 3, 0, 0), 1024), 33, 9);
fn t34(s:ints) -> ints = check_ok(parse_nlm(wr_u32_le(wr_u32_le(build_valid_nlm(s), 50, 0, 0, 0, 0), 54, 0, 0, 0, 0), 1024), 34);
fn t35(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 58, 0, 0, 0, 128), 1024), 35, 10);
fn t36(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 58, 1, 0, 0, 1), 1024), 36, 10);
fn t37(s:ints) -> ints = check_ok(parse_nlm(wr_u32_le(build_valid_nlm(s), 58, 0, 0, 0, 1), 1024), 37);
fn t38(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 62, 0, 0, 0, 128), 1024), 38, 11);
fn t39(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 66, 0, 0, 0, 128), 1024), 39, 11);
fn t40(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 62, 64, 0, 0, 0), 1024), 40, 12);
fn t41(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 66, 200, 0, 0, 0), 1024), 41, 12);
fn t42(s:ints) -> ints = check_ok(parse_nlm(wr_u32_le(wr_u32_le(build_valid_nlm(s), 62, 0, 0, 0, 0), 66, 0, 0, 0, 0), 1024), 42);
fn t43(s:ints) -> ints = check_err(parse_nlm(wr_u32_le(build_valid_nlm(s), 42, 0, 0, 0, 64), 1024), 43, 7);
fn t44(s:ints) -> ints = check_ok(parse_nlm(build_valid_nlm(s), 2048), 44);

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
  let a7 = w(a6, 7943, 1313623345) in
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
