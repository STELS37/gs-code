// GS-CODE-PURE-GS-FLI-FLC-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Autodesk Animator FLI/FLC 128-byte header & frame chunk verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Single-use __l_N helpers, branchless commits, avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..4095    : input byte buffer (1 byte per int slot, 0..255)
//   7800       : valid (1=PASS, 0=REJECT)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 128)
//                2=ERR_SIZE_OVF (LE32 size bit-31 set)
//                3=ERR_SIZE_MISMATCH (size != buf_len)
//                4=ERR_MAGIC (magic not in {0xAF11, 0xAF12})
//                5=ERR_FRAMES (frames < 1 || frames > 4000)
//                6=ERR_WIDTH (width < 1 || width > 16384)
//                7=ERR_HEIGHT (height < 1 || height > 16384)
//                8=ERR_DEPTH (depth != 8)
//                9=ERR_FLAGS (flags != 0)
//                10=ERR_OFRAME1_OVF (FLC oframe1 bit-31 set)
//                11=ERR_OFRAME1_BOUNDS (oframe1 < 128 || oframe1 >= buf_len)
//                12=ERR_OFRAME2_OVF (FLC oframe2 bit-31 set)
//                13=ERR_OFRAME2_BOUNDS (oframe2 != 0 && (oframe2 < oframe1 || oframe2 >= buf_len))
//                14=ERR_CHUNK_TRUNC (first frame chunk header exceeds buf_len)
//                15=ERR_FSIZE_OVF (chunk fsize bit-31 set)
//                16=ERR_FSIZE_MIN (fsize < 16)
//                17=ERR_FTYPE (ftype != 0xF1FA)
//                18=ERR_FSIZE_BOUNDS (oframe1 + fsize > buf_len)
//   7802       : magic (0xAF11=44817, 0xAF12=44818)
//   7803       : frames
//   7804       : width
//   7805       : height
//   7806       : depth
//   7807       : flags
//   7808       : oframe1
//   7809       : oframe2
//   7810       : fsize
//   7811       : ftype
//   7812       : file_size
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = (i >= 0 && i < 4096) ? r(s, i) : 0;

fn le16(s:ints, o:int) -> int =
  b(s, o) + b(s, o + 1) * 256;

// Safe unsigned-31-bit LE32 (returns -1 if bit 31 is set, avoiding signed i32 overflow/shifts)
fn le32_u31(s:ints, o:int) -> int =
  let b3 = b(s, o + 3) in
  b3 >= 128 ? -1 : (b(s, o) + b(s, o + 1) * 256 + b(s, o + 2) * 65536 + b3 * 16777216);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s, 0);

fn __l_hdr_commit(s:ints, fsz:int, mg:int, fr:int, wd:int, ht:int, dp:int, fl:int) -> ints =
  let s1 = w(s, 7812, fsz) in
  let s2 = w(s1, 7802, mg) in
  let s3 = w(s2, 7803, fr) in
  let s4 = w(s3, 7804, wd) in
  let s5 = w(s4, 7805, ht) in
  let s6 = w(s5, 7806, dp) in
  w(s6, 7807, fl);

fn __l_flc_commit(s:ints, of1:int, of2:int, fsize:int, ftype:int) -> ints =
  let s1 = w(s, 7808, of1) in
  let s2 = w(s1, 7809, of2) in
  let s3 = w(s2, 7810, fsize) in
  w(s3, 7811, ftype);

fn __l_finish(s:ints, err:int) -> ints =
  let s1 = w(s, 7801, err) in
  w(s1, 7800, err == 0 ? 1 : 0);

fn __l_check_chunk(s:ints, off:int, n:int) -> ints =
  let tr = (off + 16 > n) ? 1 : 0 in
  let fsz = tr == 0 ? le32_u31(s, off) : 0 in
  let ftp = tr == 0 ? le16(s, off + 4) : 0 in
  let e1 = tr == 1 ? 14 : 0 in
  let e2 = (e1 == 0 && fsz < 0) ? 15 : e1 in
  let e3 = (e2 == 0 && fsz < 16) ? 16 : e2 in
  let e4 = (e3 == 0 && ftp != 61946) ? 17 : e3 in // 0xF1FA = 61946
  let e5 = (e4 == 0 && (fsz > n - off)) ? 18 : e4 in
  let s1 = w(s, 7810, fsz >= 0 ? fsz : 0) in
  let s2 = w(s1, 7811, ftp) in
  __l_finish(s2, e5);

fn __l_check_flc(s:ints, n:int) -> ints =
  let of1 = le32_u31(s, 80) in
  let of2 = le32_u31(s, 84) in
  let e1 = of1 < 0 ? 10 : 0 in
  let e2 = (e1 == 0 && (of1 < 128 || of1 >= n)) ? 11 : e1 in
  let e3 = (e2 == 0 && of2 < 0) ? 12 : e2 in
  let e4 = (e3 == 0 && of2 != 0 && (of2 < of1 || of2 >= n)) ? 13 : e3 in
  let s1 = __l_flc_commit(s, of1 >= 0 ? of1 : 0, of2 >= 0 ? of2 : 0, 0, 0) in
  e4 != 0 ? __l_finish(s1, e4) : __l_check_chunk(s1, of1, n);

fn __l_check_fli(s:ints, n:int) -> ints =
  let s1 = __l_flc_commit(s, n > 128 ? 128 : 0, 0, 0, 0) in
  n == 128 ? __l_finish(s1, 0) : __l_check_chunk(s1, 128, n);

fn __l_parse_body(s:ints, n:int) -> ints =
  let fsz = le32_u31(s, 0) in
  let mg = le16(s, 4) in
  let fr = le16(s, 6) in
  let wd = le16(s, 8) in
  let ht = le16(s, 10) in
  let dp = le16(s, 12) in
  let fl = le16(s, 14) in
  let s1 = __l_hdr_commit(s, fsz >= 0 ? fsz : 0, mg, fr, wd, ht, dp, fl) in
  let e1 = fsz < 0 ? 2 : 0 in
  let e2 = (e1 == 0 && fsz != n) ? 3 : e1 in
  let e3 = (e2 == 0 && mg != 44817 && mg != 44818) ? 4 : e2 in // 0xAF11, 0xAF12
  let e4 = (e3 == 0 && (fr < 1 || fr > 4000)) ? 5 : e3 in
  let e5 = (e4 == 0 && (wd < 1 || wd > 16384)) ? 6 : e4 in
  let e6 = (e5 == 0 && (ht < 1 || ht > 16384)) ? 7 : e5 in
  let e7 = (e6 == 0 && dp != 8) ? 8 : e6 in
  let e8 = (e7 == 0 && fl != 0) ? 9 : e7 in
  e8 != 0 ? __l_finish(s1, e8) : (mg == 44818 ? __l_check_flc(s1, n) : __l_check_fli(s1, n));

fn parse_fli_flc(s:ints, n:int) -> ints =
  let s0 = w(w(s, 7800, 0), 7801, 0) in
  let s1 = __l_flc_commit(s0, 0, 0, 0, 0) in
  n < 128 ? __l_finish(s1, 1) : __l_parse_body(s1, n);

// ---- Test buffer builders ----

fn put_le16(s:ints, o:int, v:int) -> ints =
  let lo = v & 255 in
  let hi = (v / 256) & 255 in
  w(w(s, o, lo), o + 1, hi);

fn put_le32(s:ints, o:int, v:int) -> ints =
  let b0 = v & 255 in
  let b1 = (v / 256) & 255 in
  let b2 = (v / 65536) & 255 in
  let b3 = (v / 16777216) & 255 in
  let s1 = w(s, o, b0) in
  let s2 = w(s1, o + 1, b1) in
  let s3 = w(s2, o + 2, b2) in
  w(s3, o + 3, b3);

fn put_chunk(s:ints, off:int, fsz:int, ftp:int) -> ints =
  let s1 = put_le32(s, off, fsz) in
  let s2 = put_le16(s1, off + 4, ftp) in
  let s3 = put_le16(s2, off + 6, 0) in
  put_le32(s3, off + 8, 0);

// Valid FLI (0xAF11) 128-byte header + 16-byte frame chunk = 144 B
fn build_fli_ok(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = put_le32(s0, 0, 144) in
  let s2 = put_le16(s1, 4, 44817) in
  let s3 = put_le16(s2, 6, 10) in
  let s4 = put_le16(s3, 8, 320) in
  let s5 = put_le16(s4, 10, 200) in
  let s6 = put_le16(s5, 12, 8) in
  let s7 = put_le16(s6, 14, 0) in
  put_chunk(s7, 128, 16, 61946);

// Valid FLC (0xAF12) 128-byte header + 24-byte frame1 @ 128 + 16-byte frame2 @ 152 = 168 B
fn build_flc_ok(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = put_le32(s0, 0, 168) in
  let s2 = put_le16(s1, 4, 44818) in
  let s3 = put_le16(s2, 6, 2) in
  let s4 = put_le16(s3, 8, 640) in
  let s5 = put_le16(s4, 10, 480) in
  let s6 = put_le16(s5, 12, 8) in
  let s7 = put_le16(s6, 14, 0) in
  let s8 = put_le32(s7, 80, 128) in
  let s9 = put_le32(s8, 84, 152) in
  let s10 = put_chunk(s9, 128, 24, 61946) in
  put_chunk(s10, 152, 16, 61946);

fn rec(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);

fn chk_valid(s:ints, tid:int, n:int, exp_mg:int, exp_fr:int, exp_w:int, exp_h:int, exp_of1:int) -> ints =
  let s1 = parse_fli_flc(s, n) in
  let ok = (r(s1, 7800) == 1 &&
            r(s1, 7801) == 0 &&
            r(s1, 7802) == exp_mg &&
            r(s1, 7803) == exp_fr &&
            r(s1, 7804) == exp_w &&
            r(s1, 7805) == exp_h &&
            r(s1, 7808) == exp_of1) ? 1 : 0 in
  rec(s1, tid, ok);

fn chk_err(s:ints, tid:int, n:int, exp_e:int) -> ints =
  let s1 = parse_fli_flc(s, n) in
  let ok = (r(s1, 7800) == 0 && r(s1, 7801) == exp_e) ? 1 : 0 in
  rec(s1, tid, ok);

// ---- Group 1: Header Framing (Tests 1..15) ----
fn t01(s:ints) -> ints = chk_valid(build_fli_ok(s), 1, 144, 44817, 10, 320, 200, 128);
fn t02(s:ints) -> ints = chk_valid(build_flc_ok(s), 2, 168, 44818, 2, 640, 480, 128);
fn t03(s:ints) -> ints =
  let s0 = put_le32(clr_buf(s, 128), 0, 128) in
  let s1 = put_le16(s0, 4, 44817) in
  let s2 = put_le16(s1, 6, 1) in
  let s3 = put_le16(s2, 8, 1) in
  let s4 = put_le16(s3, 10, 1) in
  let s5 = put_le16(s4, 12, 8) in
  chk_valid(s5, 3, 128, 44817, 1, 1, 1, 0);
fn t04(s:ints) -> ints = chk_err(clr_buf(s, 128), 4, 0, 1);
fn t05(s:ints) -> ints = chk_err(build_flc_ok(s), 5, 127, 1);
fn t06(s:ints) -> ints = chk_err(w(build_flc_ok(s), 3, 128), 6, 168, 2); // LE32 size bit-31
fn t07(s:ints) -> ints = chk_err(w(build_flc_ok(s), 3, 255), 7, 168, 2);
fn t08(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 0, 167), 8, 168, 3);
fn t09(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 0, 169), 9, 168, 3);
fn t10(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 4, 44816), 10, 168, 4); // 0xAF10
fn t11(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 4, 44819), 11, 168, 4); // 0xAF13
fn t12(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 4, 0), 12, 168, 4);
fn t13(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 6, 0), 13, 168, 5);
fn t14(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 6, 4001), 14, 168, 5);
fn t15(s:ints) -> ints = chk_valid(put_le16(build_flc_ok(s), 6, 4000), 15, 168, 44818, 4000, 640, 480, 128);

// ---- Group 2: Dimensions, Depth, Flags & FLC Offsets (Tests 16..30) ----
fn t16(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 8, 0), 16, 168, 6);
fn t17(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 8, 16385), 17, 168, 6);
fn t18(s:ints) -> ints = chk_valid(put_le16(build_flc_ok(s), 8, 16384), 18, 168, 44818, 2, 16384, 480, 128);
fn t19(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 10, 0), 19, 168, 7);
fn t20(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 10, 16385), 20, 168, 7);
fn t21(s:ints) -> ints = chk_valid(put_le16(build_flc_ok(s), 10, 16384), 21, 168, 44818, 2, 640, 16384, 128);
fn t22(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 12, 0), 22, 168, 8);
fn t23(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 12, 16), 23, 168, 8);
fn t24(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 12, 24), 24, 168, 8);
fn t25(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 14, 1), 25, 168, 9);
fn t26(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 14, 3), 26, 168, 9);
fn t27(s:ints) -> ints = chk_err(w(build_flc_ok(s), 83, 128), 27, 168, 10); // oframe1 bit-31
fn t28(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 80, 0), 28, 168, 11);
fn t29(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 80, 127), 29, 168, 11);
fn t30(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 80, 168), 30, 168, 11);

// ---- Group 3: oframe2 & First Frame Chunk Guards (Tests 31..44) ----
fn t31(s:ints) -> ints = chk_err(w(build_flc_ok(s), 87, 128), 31, 168, 12); // oframe2 bit-31
fn t32(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 84, 127), 32, 168, 13); // oframe2 < oframe1
fn t33(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 84, 168), 33, 168, 13); // oframe2 == buf_len
fn t34(s:ints) -> ints = chk_valid(put_le32(build_flc_ok(s), 84, 0), 34, 168, 44818, 2, 640, 480, 128); // optional oframe2=0
fn t35(s:ints) -> ints = chk_valid(put_le32(build_flc_ok(s), 84, 128), 35, 168, 44818, 2, 640, 480, 128); // oframe2 == oframe1
fn t36(s:ints) -> ints =
  let s1 = put_le32(build_flc_ok(s), 80, 160) in
  let s2 = put_le32(s1, 84, 0) in
  chk_err(s2, 36, 168, 14); // chunk header truncated (160+16 > 168)
fn t37(s:ints) -> ints = chk_err(w(build_flc_ok(s), 131, 128), 37, 168, 15); // fsize bit-31
fn t38(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 128, 15), 38, 168, 16); // fsize < 16
fn t39(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 128, 0), 39, 168, 16);
fn t40(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 132, 61945), 40, 168, 17); // 0xF1F9
fn t41(s:ints) -> ints = chk_err(put_le16(build_flc_ok(s), 132, 61947), 41, 168, 17); // 0xF1FB
fn t42(s:ints) -> ints = chk_err(put_le32(build_flc_ok(s), 128, 41), 42, 168, 18); // 128 + 41 > 168
fn t43(s:ints) -> ints =
  let s1 = put_le32(build_flc_ok(s), 84, 0) in
  let s2 = put_le32(s1, 128, 40) in
  chk_valid(s2, 43, 168, 44818, 2, 640, 480, 128); // exact EOF 128 + 40 == 168
fn t44(s:ints) -> ints =
  let s1 = put_le32(build_fli_ok(s), 128, 17) in
  chk_err(s1, 44, 144, 18); // FLI chunk overflow 128 + 17 > 144

// ---- Suite runner ----
fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let dst = ctx - start * 256 in
  let prev = r(s, 7936 + dst) in
  let v = r(s, 7943 + start + i) in
  w(s, 7936 + dst, (prev == 1 && v == 1) ? 1 : 0);

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let v = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let s1 = w(s, 7937, p + v) in
  w(s1, 7939, (ff == 0 && v == 0) ? (i + 1) : ff);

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
  let a7 = w(a6, 7943, 1179404611) in // 0x464C4943 "FLIC"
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
