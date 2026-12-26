// GS-CODE-PURE-GS-WAL-QUAKE2-TEX-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc id Software Quake II .wal miptex 100-byte LE header verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..255     : input header buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 100)
//                2=ERR_NAME_EMPTY (name[0] == 0)
//                3=ERR_NAME_CTRL (name has non-printable ASCII < 0x20 or > 0x7E)
//                4=ERR_NAME_GARBAGE (non-zero byte after first NUL in name)
//                5=ERR_WIDTH_OVF (width bit-31 set)
//                6=ERR_WIDTH (width < 16 || > 4096 || width % 16 != 0)
//                7=ERR_HEIGHT_OVF (height bit-31 set)
//                8=ERR_HEIGHT (height < 16 || > 4096 || height % 16 != 0)
//                9=ERR_ANIM_CTRL (animname has non-printable ASCII < 0x20 or > 0x7E)
//                10=ERR_ANIM_GARBAGE (non-zero byte after first NUL in animname)
//                11=ERR_OFS_OVF (any of offsets[0..3] has bit-31 set)
//                12=ERR_OFS0_MIN (offsets[0] < 100)
//                13=ERR_OFS_ORDER (!(offsets[0] < offsets[1] < offsets[2] < offsets[3]))
//                14=ERR_MIP0_FIT (offsets[0] + w*h > offsets[1])
//                15=ERR_MIP1_FIT (offsets[1] + (w/2)*(h/2) > offsets[2])
//                16=ERR_MIP2_FIT (offsets[2] + (w/4)*(h/4) > offsets[3])
//                17=ERR_MIP3_FIT (offsets[3] + (w/8)*(h/8) > buf_len)
//   7801       : tmp_seen_nul
//   7802       : tmp_str_err
//   7803       : tmp_str_len
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// Safe unsigned-31-bit LE32 (returns -1 if bit 31 is set, avoiding signed i32 overflow/shifts)
fn le32_u31(s:ints, o:int) -> int =
  let b3 = r(s, o + 3) in
  b3 >= 128 ? -1 : (r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + b3 * 16777216);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_hdr(s:ints) -> ints = iterate(__l_clr_step, 128, s, 0);

fn wr_u32_le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn wr_u32_val(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let b1 = (v / 256) % 256 in
  let b2 = (v / 65536) % 256 in
  let b3 = (v / 16777216) % 128 in
  wr_u32_le(s, off, b0, b1, b2, b3);

// Strict 32-byte printable ASCII NUL-padded string validator
// Writes 7802 = 0 (ok), 1 (ctrl), 2 (garbage after NUL); 7803 = length
fn __l_str_after_nul(s:ints, b:int) -> ints =
  b != 0 ? w(s, 7802, 2) : s;

fn __l_str_char(s:ints, b:int) -> ints =
  (b < 32 || b > 126) ? w(s, 7802, 1) : w(s, 7803, r(s, 7803) + 1);

fn __l_str_before_nul(s:ints, b:int) -> ints =
  b == 0 ? w(s, 7801, 1) : __l_str_char(s, b);

fn __l_str_step(s:ints, i:int, off:int) -> ints =
  r(s, 7802) != 0 ? s :
  (r(s, 7801) != 0 ? __l_str_after_nul(s, r(s, off + i)) : __l_str_before_nul(s, r(s, off + i)));

fn __l_check_str32(s:ints, off:int) -> ints =
  let s1 = w(s, 7801, 0) in
  let s2 = w(s1, 7802, 0) in
  let s3 = w(s2, 7803, 0) in
  iterate(__l_str_step, 32, s3, off);

fn __l_parse_fields(s:ints, buf_len:int) -> ints =
  let s1 = __l_check_str32(s, 0) in
  let nerr = r(s1, 7802) in
  let nlen = r(s1, 7803) in
  let s2 = __l_check_str32(s1, 56) in
  let aerr = r(s2, 7802) in
  let wd = le32_u31(s2, 32) in
  let ht = le32_u31(s2, 36) in
  let o0 = le32_u31(s2, 40) in
  let o1 = le32_u31(s2, 44) in
  let o2 = le32_u31(s2, 48) in
  let o3 = le32_u31(s2, 52) in
  let m0 = wd * ht in
  let m1 = (wd / 2) * (ht / 2) in
  let m2 = (wd / 4) * (ht / 4) in
  let m3 = (wd / 8) * (ht / 8) in
  let ofs_ovf = (o0 < 0 || o1 < 0 || o2 < 0 || o3 < 0) ? 1 : 0 in
  let ofs_ord = (o0 >= o1 || o1 >= o2 || o2 >= o3) ? 1 : 0 in
  let e = nerr == 1 ? 3 :
          (nerr == 2 ? 4 :
          (nlen == 0 ? 2 :
          (wd < 0 ? 5 :
          ((wd < 16 || wd > 4096 || wd % 16 != 0) ? 6 :
          (ht < 0 ? 7 :
          ((ht < 16 || ht > 4096 || ht % 16 != 0) ? 8 :
          (aerr == 1 ? 9 :
          (aerr == 2 ? 10 :
          (ofs_ovf != 0 ? 11 :
          (o0 < 100 ? 12 :
          (ofs_ord != 0 ? 13 :
          (o0 + m0 > o1 ? 14 :
          (o1 + m1 > o2 ? 15 :
          (o2 + m2 > o3 ? 16 :
          (o3 + m3 > buf_len ? 17 : 0))))))))))))))) in
  w(s2, 7800, e);

fn parse_wal(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 100 ? w(s0, 7800, 1) : __l_parse_fields(s0, buf_len);

// Baseline valid 16x16 .wal header (name="wall", animname="wall2")
// m0=256, m1=64, m2=16, m3=4; o0=100, o1=356, o2=420, o3=436, min_end=440 (buf_len=512)
fn build_valid_wal(s:ints) -> ints =
  let s0 = clr_hdr(s) in
  let s1 = w(s0, 0, 119) in
  let s2 = w(s1, 1, 97) in
  let s3 = w(s2, 2, 108) in
  let s4 = w(s3, 3, 108) in
  let s5 = wr_u32_val(s4, 32, 16) in
  let s6 = wr_u32_val(s5, 36, 16) in
  let s7 = wr_u32_val(s6, 40, 100) in
  let s8 = wr_u32_val(s7, 44, 356) in
  let s9 = wr_u32_val(s8, 48, 420) in
  let s10 = wr_u32_val(s9, 52, 436) in
  let s11 = w(s10, 56, 119) in
  let s12 = w(s11, 57, 97) in
  let s13 = w(s12, 58, 108) in
  let s14 = w(s13, 59, 108) in
  w(s14, 60, 50);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + name validation + width
fn t01(s:ints) -> ints = check_err(parse_wal(build_valid_wal(s), 512), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_wal(build_valid_wal(s), 440), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_wal(build_valid_wal(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_wal(build_valid_wal(s), 99), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 0, 0), 512), 5, 2);
fn t06(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 0, 0), 512), 6, 4);
fn t07(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 1, 7), 512), 7, 3);
fn t08(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 1, 127), 512), 8, 3);
fn t09(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 31, 65), 512), 9, 4);
fn t10(s:ints) -> ints = check_err(parse_wal(wr_u32_le(build_valid_wal(s), 32, 16, 0, 0, 128), 512), 10, 5);
fn t11(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 32, 0), 512), 11, 6);
fn t12(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 32, 8), 512), 12, 6);
fn t13(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 32, 24), 512), 13, 6);
fn t14(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 32, 4112), 512), 14, 6);
fn t15(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 32, 4097), 512), 15, 6);

// Group 2 (16..30): height + animname + offsets bit-31
fn t16(s:ints) -> ints = check_err(parse_wal(wr_u32_le(build_valid_wal(s), 36, 16, 0, 0, 128), 512), 16, 7);
fn t17(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 36, 0), 512), 17, 8);
fn t18(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 36, 15), 512), 18, 8);
fn t19(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 36, 20), 512), 19, 8);
fn t20(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 36, 4112), 512), 20, 8);
fn t21(s:ints) -> ints = check_err(parse_wal(w(w(w(w(w(build_valid_wal(s), 56, 0), 57, 0), 58, 0), 59, 0), 60, 0), 512), 21, 0);
fn t22(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 57, 10), 512), 22, 9);
fn t23(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 57, 200), 512), 23, 9);
fn t24(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 70, 65), 512), 24, 10);
fn t25(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 87, 65), 512), 25, 10);
fn t26(s:ints) -> ints = check_err(parse_wal(wr_u32_le(build_valid_wal(s), 40, 100, 0, 0, 128), 512), 26, 11);
fn t27(s:ints) -> ints = check_err(parse_wal(wr_u32_le(build_valid_wal(s), 44, 100, 1, 0, 128), 512), 27, 11);
fn t28(s:ints) -> ints = check_err(parse_wal(wr_u32_le(build_valid_wal(s), 48, 164, 1, 0, 128), 512), 28, 11);
fn t29(s:ints) -> ints = check_err(parse_wal(wr_u32_le(build_valid_wal(s), 52, 180, 1, 0, 128), 512), 29, 11);
fn t30(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 40, 99), 512), 30, 12);

// Group 3 (31..44): offset ordering + mipmap fit guards + valid 32x32 / 4096x4096
fn t31(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 40, 0), 512), 31, 12);
fn t32(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 44, 100), 512), 32, 13);
fn t33(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 48, 356), 512), 33, 13);
fn t34(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 52, 420), 512), 34, 13);
fn t35(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 52, 300), 512), 35, 13);
fn t36(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 44, 355), 512), 36, 14);
fn t37(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 48, 419), 512), 37, 15);
fn t38(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 52, 435), 512), 38, 16);
fn t39(s:ints) -> ints = check_err(parse_wal(build_valid_wal(s), 439), 39, 17);
fn t40(s:ints) -> ints = check_err(parse_wal(wr_u32_val(build_valid_wal(s), 40, 120), 512), 40, 14);
fn t41(s:ints) -> ints = check_err(parse_wal(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(build_valid_wal(s), 32, 32), 36, 32), 40, 100), 44, 1124), 48, 1380), 52, 1444), 1460), 41, 0);
fn t42(s:ints) -> ints = check_err(parse_wal(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(build_valid_wal(s), 32, 4096), 36, 4096), 40, 100), 44, 16777316), 48, 20971620), 52, 22020196), 22282340), 42, 0);
fn t43(s:ints) -> ints = check_err(parse_wal(wr_u32_val(wr_u32_val(wr_u32_val(build_valid_wal(s), 44, 400), 48, 500), 52, 600), 604), 43, 0);
fn t44(s:ints) -> ints = check_err(parse_wal(w(build_valid_wal(s), 31, 0), 512), 44, 0);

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
  let a7 = w(a6, 7943, 1463897138) in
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
