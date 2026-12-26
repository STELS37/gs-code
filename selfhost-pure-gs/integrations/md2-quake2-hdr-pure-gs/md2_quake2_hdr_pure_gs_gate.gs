// GS-CODE-PURE-GS-MD2-QUAKE2-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc id Software Quake II MD2 68-byte LE header security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..255     : input header buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 68)
//                2=ERR_MAGIC (ident != "IDP2")
//                3=ERR_VERSION (version != 8)
//                4=ERR_SKINWIDTH (skinwidth < 1 || > 4096 or bit-31)
//                5=ERR_SKINHEIGHT (skinheight < 1 || > 4096 or bit-31)
//                6=ERR_NUM_SKINS (num_skins > 32 or bit-31)
//                7=ERR_NUM_XYZ (num_xyz < 3 || > 2048 or bit-31)
//                8=ERR_NUM_ST_OVF (num_st bit-31 set)
//                9=ERR_NUM_TRIS (num_tris < 1 || > 4096 or bit-31)
//                10=ERR_NUM_GLCMDS_OVF (num_glcmds bit-31 set)
//                11=ERR_NUM_FRAMES (num_frames < 1 || > 1024 or bit-31)
//                12=ERR_FRAMESIZE_OVF (framesize bit-31 set)
//                13=ERR_FRAMESIZE_MISMATCH (framesize != 40 + num_xyz * 4)
//                14=ERR_OFS_OVF (any of ofs_skins..ofs_end has bit-31 set)
//                15=ERR_OFS_ORDER (!(68 <= ofs_skins <= ofs_st <= ofs_tris <= ofs_frames <= ofs_glcmds <= ofs_end))
//                16=ERR_OFS_END_BOUNDS (ofs_end > buf_len)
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

fn __l_check_magic(s:ints) -> int =
  (r(s, 0) == 73 && r(s, 1) == 68 && r(s, 2) == 80 && r(s, 3) == 50) ? 1 : 0;

fn __l_parse_fields(s:ints, buf_len:int) -> ints =
  let mag_ok = __l_check_magic(s) in
  let ver = le32_u31(s, 4) in
  let sw = le32_u31(s, 8) in
  let sh = le32_u31(s, 12) in
  let fsz = le32_u31(s, 16) in
  let nsk = le32_u31(s, 20) in
  let nxyz = le32_u31(s, 24) in
  let nst = le32_u31(s, 28) in
  let ntri = le32_u31(s, 32) in
  let ngl = le32_u31(s, 36) in
  let nfr = le32_u31(s, 40) in
  let osk = le32_u31(s, 44) in
  let ost = le32_u31(s, 48) in
  let otri = le32_u31(s, 52) in
  let ofr = le32_u31(s, 56) in
  let ogl = le32_u31(s, 60) in
  let oend = le32_u31(s, 64) in
  let ofs_ovf = (osk < 0 || ost < 0 || otri < 0 || ofr < 0 || ogl < 0 || oend < 0) ? 1 : 0 in
  let ofs_bad = (osk < 68 || osk > ost || ost > otri || otri > ofr || ofr > ogl || ogl > oend) ? 1 : 0 in
  let e = mag_ok == 0 ? 2 :
          (ver != 8 ? 3 :
          ((sw < 1 || sw > 4096) ? 4 :
          ((sh < 1 || sh > 4096) ? 5 :
          ((nsk < 0 || nsk > 32) ? 6 :
          ((nxyz < 3 || nxyz > 2048) ? 7 :
          (nst < 0 ? 8 :
          ((ntri < 1 || ntri > 4096) ? 9 :
          (ngl < 0 ? 10 :
          ((nfr < 1 || nfr > 1024) ? 11 :
          (fsz < 0 ? 12 :
          (fsz != 40 + nxyz * 4 ? 13 :
          (ofs_ovf != 0 ? 14 :
          (ofs_bad != 0 ? 15 :
          (oend > buf_len ? 16 : 0)))))))))))))) in
  w(s, 7800, e);

fn parse_md2(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 68 ? w(s0, 7800, 1) : __l_parse_fields(s0, buf_len);

// Baseline valid MD2 header (buf_len = 512)
// ident="IDP2", version=8, sw=256, sh=256, num_xyz=8, framesize=40+8*4=72
// num_skins=1, num_st=4, num_tris=6, num_glcmds=10, num_frames=2
// offsets: osk=68, ost=132, otri=148, ofr=220, ogl=364, oend=404 (<= 512)
fn build_valid_md2(s:ints) -> ints =
  let s0 = clr_hdr(s) in
  let s1 = wr_u32_le(s0, 0, 73, 68, 80, 50) in
  let s2 = wr_u32_val(s1, 4, 8) in
  let s3 = wr_u32_val(s2, 8, 256) in
  let s4 = wr_u32_val(s3, 12, 256) in
  let s5 = wr_u32_val(s4, 16, 72) in
  let s6 = wr_u32_val(s5, 20, 1) in
  let s7 = wr_u32_val(s6, 24, 8) in
  let s8 = wr_u32_val(s7, 28, 4) in
  let s9 = wr_u32_val(s8, 32, 6) in
  let s10 = wr_u32_val(s9, 36, 10) in
  let s11 = wr_u32_val(s10, 40, 2) in
  let s12 = wr_u32_val(s11, 44, 68) in
  let s13 = wr_u32_val(s12, 48, 132) in
  let s14 = wr_u32_val(s13, 52, 148) in
  let s15 = wr_u32_val(s14, 56, 220) in
  let s16 = wr_u32_val(s15, 60, 364) in
  wr_u32_val(s16, 64, 404);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + magic + version + skinwidth/skinheight
fn t01(s:ints) -> ints = check_err(parse_md2(build_valid_md2(s), 512), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_md2(build_valid_md2(s), 404), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_md2(build_valid_md2(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_md2(build_valid_md2(s), 67), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_md2(w(build_valid_md2(s), 0, 74), 512), 5, 2);
fn t06(s:ints) -> ints = check_err(parse_md2(w(build_valid_md2(s), 3, 51), 512), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 4, 7), 512), 7, 3);
fn t08(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 4, 9), 512), 8, 3);
fn t09(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 4, 8, 0, 0, 128), 512), 9, 3);
fn t10(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 8, 0), 512), 10, 4);
fn t11(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 8, 4097), 512), 11, 4);
fn t12(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 8, 0, 1, 0, 128), 512), 12, 4);
fn t13(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 12, 0), 512), 13, 5);
fn t14(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 12, 4097), 512), 14, 5);
fn t15(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 12, 0, 1, 0, 128), 512), 15, 5);

// Group 2 (16..30): counts + valid bounds + framesize
fn t16(s:ints) -> ints = check_err(parse_md2(wr_u32_val(wr_u32_val(build_valid_md2(s), 8, 4096), 12, 4096), 512), 16, 0);
fn t17(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 20, 0), 512), 17, 0);
fn t18(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 20, 32), 512), 18, 0);
fn t19(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 20, 33), 512), 19, 6);
fn t20(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 20, 1, 0, 0, 128), 512), 20, 6);
fn t21(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 24, 2), 512), 21, 7);
fn t22(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 24, 2049), 512), 22, 7);
fn t23(s:ints) -> ints = check_err(parse_md2(wr_u32_val(wr_u32_val(build_valid_md2(s), 24, 3), 16, 52), 512), 23, 0);
fn t24(s:ints) -> ints = check_err(parse_md2(wr_u32_val(wr_u32_val(build_valid_md2(s), 24, 2048), 16, 8232), 512), 24, 0);
fn t25(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 28, 1, 0, 0, 128), 512), 25, 8);
fn t26(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 32, 0), 512), 26, 9);
fn t27(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 32, 4097), 512), 27, 9);
fn t28(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 36, 1, 0, 0, 128), 512), 28, 10);
fn t29(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 40, 0), 512), 29, 11);
fn t30(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 40, 1025), 512), 30, 11);

// Group 3 (31..44): framesize + offset bit-31 + offset monotonicity + ofs_end bounds
fn t31(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 16, 72, 0, 0, 128), 512), 31, 12);
fn t32(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 16, 71), 512), 32, 13);
fn t33(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 16, 76), 512), 33, 13);
fn t34(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 44, 68, 0, 0, 128), 512), 34, 14);
fn t35(s:ints) -> ints = check_err(parse_md2(wr_u32_le(build_valid_md2(s), 64, 148, 1, 0, 128), 512), 35, 14);
fn t36(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 44, 67), 512), 36, 15);
fn t37(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 48, 64), 512), 37, 15);
fn t38(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 52, 100), 512), 38, 15);
fn t39(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 56, 140), 512), 39, 15);
fn t40(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 60, 200), 512), 40, 15);
fn t41(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 64, 300), 512), 41, 15);
fn t42(s:ints) -> ints = check_err(parse_md2(build_valid_md2(s), 403), 42, 16);
fn t43(s:ints) -> ints = check_err(parse_md2(wr_u32_val(build_valid_md2(s), 40, 1024), 512), 43, 0);
fn t44(s:ints) -> ints = check_err(parse_md2(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(wr_u32_val(build_valid_md2(s), 44, 68), 48, 68), 52, 68), 56, 68), 60, 68), 64, 68), 68), 44, 0);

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
  let a7 = w(a6, 7943, 1229213746) in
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
