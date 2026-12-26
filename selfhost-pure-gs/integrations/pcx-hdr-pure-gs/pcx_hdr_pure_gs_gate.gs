// Pure-GS zero-libc ZSoft PCX 128-byte header & VGA palette security guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le16(s:ints, base:int, off:int) -> int =
  r(s, base + off) + r(s, base + off + 1) * 256;

fn is_valid_version(v:int) -> int =
  (v == 0 || v == 2 || v == 3 || v == 4 || v == 5) ? 1 : 0;

fn is_valid_bpp(bpp:int) -> int =
  (bpp == 1 || bpp == 2 || bpp == 4 || bpp == 8) ? 1 : 0;

fn is_valid_planes(p:int) -> int =
  (p == 1 || p == 3 || p == 4) ? 1 : 0;

fn is_valid_pal_info(pi:int) -> int =
  (pi == 0 || pi == 1 || pi == 2) ? 1 : 0;

// Filler bytes [74..127] must all be zero.
fn filler_step(s:ints, idx:int) -> ints =
  let cur = r(s, 100 + 74 + idx) in
  let ok = r(s, 99) in
  w(s, 99, (cur == 0) ? ok : 0);

fn check_filler_zero(s:ints) -> ints =
  let s1 = w(s, 99, 1) in
  iterate(filler_step, 54, s1);

// Validate PCX header + payload + optional trailing 256-color VGA palette.
// Input buffer sits at s[100 .. 100 + buf_len - 1].
// Returns status code in s[90]:
//   0 = OK
//   1 = buf_len < 128
//   2 = bad manufacturer (!= 0x0A)
//   3 = bad version
//   4 = bad encoding
//   5 = bad bpp
//   6 = bad window (xmax < xmin or ymax < ymin)
//   7 = width/height bomb or zero
//   8 = bad reserved1 (!= 0)
//   9 = bad num_color_planes
//   10 = bad bytes_per_line (zero or odd)
//   11 = bytes_per_line too small for width*bpp
//   12 = bad palette_info
//   13 = non-zero filler bytes [74..127]
//   14 = uncompressed payload truncation/overflow
//   15 = missing/invalid VGA palette marker 0x0C or length (< 769 trailing)
fn validate_pcx(s:ints, buf_len:int) -> ints =
  let s1 = check_filler_zero(s) in
  let filler_ok = r(s1, 99) in
  let mfg = r(s1, 100 + 0) in
  let ver = r(s1, 100 + 1) in
  let enc = r(s1, 100 + 2) in
  let bpp = r(s1, 100 + 3) in
  let xmin = le16(s1, 100, 4) in
  let ymin = le16(s1, 100, 6) in
  let xmax = le16(s1, 100, 8) in
  let ymax = le16(s1, 100, 10) in
  let res1 = r(s1, 100 + 64) in
  let planes = r(s1, 100 + 65) in
  let bpl = le16(s1, 100, 66) in
  let pinfo = le16(s1, 100, 68) in
  let wd = xmax - xmin + 1 in
  let ht = ymax - ymin + 1 in
  let need_bpl_bits = wd * bpp in
  let have_bpl_bits = bpl * 8 in
  let needs_vga = (ver == 5 && bpp == 8 && planes == 1) ? 1 : 0 in
  let raw_sz = ht * planes * bpl in
  let raw_overflow = (ht > 16384 || planes > 4 || bpl > 32768 || raw_sz < 0 || raw_sz > 268435456) ? 1 : 0 in
  let pal_off = buf_len - 769 in
  let pal_ok = (needs_vga == 0) ? 1 :
    ((buf_len >= 128 + 769 && r(s1, 100 + pal_off) == 12) ? 1 : 0) in
  let payload_cap = (needs_vga == 1) ? (buf_len - 128 - 769) : (buf_len - 128) in
  let payload_ok = (enc == 1) ? ((payload_cap >= 0) ? 1 : 0) :
    ((raw_overflow == 0 && raw_sz <= payload_cap) ? 1 : 0) in
  let code =
    (buf_len < 128) ? 1 :
    (mfg != 10) ? 2 :
    (is_valid_version(ver) == 0) ? 3 :
    (enc != 0 && enc != 1) ? 4 :
    (is_valid_bpp(bpp) == 0) ? 5 :
    (xmax < xmin || ymax < ymin) ? 6 :
    (wd < 1 || wd > 16384 || ht < 1 || ht > 16384) ? 7 :
    (res1 != 0) ? 8 :
    (is_valid_planes(planes) == 0) ? 9 :
    (bpl <= 0 || (bpl % 2) != 0) ? 10 :
    (have_bpl_bits < need_bpl_bits) ? 11 :
    (is_valid_pal_info(pinfo) == 0) ? 12 :
    (filler_ok == 0) ? 13 :
    (payload_ok == 0) ? 14 :
    (pal_ok == 0) ? 15 : 0 in
  w(s1, 90, code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);

fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 1024, s);

fn write_le16(s:ints, off:int, v:int) -> ints =
  let lo = v % 256 in
  let hi = (v / 256) % 256 in
  let s1 = w(s, 100 + off, lo) in
  w(s1, 100 + off + 1, hi);

fn __l_01(s:ints) -> ints = w(s, 100 + 0, 10);
fn __l_02(s:ints) -> ints = w(s, 100 + 1, 5);
fn __l_03(s:ints) -> ints = w(s, 100 + 2, 0);
fn __l_04(s:ints) -> ints = w(s, 100 + 3, 8);
fn __l_05(s:ints) -> ints = write_le16(s, 4, 0);
fn __l_06(s:ints) -> ints = write_le16(s, 6, 0);
fn __l_07(s:ints) -> ints = write_le16(s, 8, 3);
fn __l_08(s:ints) -> ints = write_le16(s, 10, 3);
fn __l_09(s:ints) -> ints = w(s, 100 + 64, 0);
fn __l_10(s:ints) -> ints = w(s, 100 + 65, 1);
fn __l_11(s:ints) -> ints = write_le16(s, 66, 4);
fn __l_12(s:ints) -> ints = write_le16(s, 68, 1);

// Valid base: 128B header + 16B raw pixels (4x4x8bpp) + 1B 0x0C + 768B palette = 913B.
fn build_valid_v5_raw(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = __l_01(s1) in
  let s3 = __l_02(s2) in
  let s4 = __l_03(s3) in
  let s5 = __l_04(s4) in
  let s6 = __l_05(s5) in
  let s7 = __l_06(s6) in
  let s8 = __l_07(s7) in
  let s9 = __l_08(s8) in
  let s10 = __l_09(s9) in
  let s11 = __l_10(s10) in
  let s12 = __l_11(s11) in
  let s13 = __l_12(s12) in
  w(s13, 100 + 144, 12);

// Valid RLE v5 8bpp 1-plane: 128B hdr + 8B RLE + 769B VGA pal = 905B.
fn build_valid_v5_rle(s:ints) -> ints =
  let s1 = build_valid_v5_raw(s) in
  let s2 = w(s1, 100 + 2, 1) in
  let s3 = w(s2, 100 + 144, 0) in
  w(s3, 100 + 136, 12);

// Valid v3 4bpp 1-plane raw (no VGA palette): 4x4 => bpl=2, raw=8 => total=136B.
fn build_valid_v3_4bpp(s:ints) -> ints =
  let s1 = build_valid_v5_raw(s) in
  let s2 = w(s1, 100 + 1, 3) in
  let s3 = w(s2, 100 + 3, 4) in
  let s4 = write_le16(s3, 66, 2) in
  w(s4, 100 + 144, 0);

// Valid v5 8bpp 3-plane RGB raw (no VGA palette): 4x4 => bpl=4, raw=48 => total=176B.
fn build_valid_v5_rgb(s:ints) -> ints =
  let s1 = build_valid_v5_raw(s) in
  let s2 = w(s1, 100 + 65, 3) in
  w(s2, 100 + 144, 0);

fn record_check(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

fn t00(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_raw(s), 913), 0, 0);
fn t01(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_rle(s), 905), 1, 0);
fn t02(s:ints) -> ints = record_check(validate_pcx(build_valid_v3_4bpp(s), 136), 2, 0);
fn t03(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_rgb(s), 176), 3, 0);
fn t04(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v3_4bpp(s), 100 + 1, 0), 136), 4, 0);
fn t05(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v3_4bpp(s), 100 + 1, 2), 136), 5, 0);
fn t06(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v3_4bpp(s), 100 + 1, 4), 136), 6, 0);
fn t07(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v3_4bpp(s), 100 + 3, 1), 136), 7, 0);
fn t08(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v3_4bpp(s), 100 + 3, 2), 136), 8, 0);
fn t09(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_rgb(s), 100 + 65, 4), 192), 9, 0);
fn t10(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v3_4bpp(s), 68, 0), 136), 10, 0);
fn t11(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v3_4bpp(s), 68, 2), 136), 11, 0);
fn t12(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_raw(s), 127), 12, 1);
fn t13(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_raw(s), 0), 13, 1);
fn t14(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_raw(s), 64), 14, 1);
fn t15(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 0, 9), 913), 15, 2);
fn t16(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 0, 0), 913), 16, 2);
fn t17(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 1, 1), 913), 17, 3);
fn t18(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 1, 6), 913), 18, 3);
fn t19(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 1, 255), 913), 19, 3);
fn t20(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 2, 2), 913), 20, 4);
fn t21(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 2, 255), 913), 21, 4);
fn t22(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 3, 0), 913), 22, 5);
fn t23(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 3, 3), 913), 23, 5);
fn t24(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 3, 16), 913), 24, 5);
fn t25(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 4, 10), 913), 25, 6);
fn t26(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 6, 10), 913), 26, 6);
fn t27(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 8, 16384), 913), 27, 7);
fn t28(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 10, 16384), 913), 28, 7);
fn t29(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 64, 1), 913), 29, 8);
fn t30(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 65, 0), 913), 30, 9);
fn t31(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 65, 2), 913), 31, 9);
fn t32(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 65, 5), 913), 32, 9);
fn t33(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 66, 0), 913), 33, 10);
fn t34(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 66, 3), 913), 34, 10);
fn t35(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 66, 5), 913), 35, 10);
fn t36(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 66, 2), 913), 36, 11);
fn t37(s:ints) -> ints = record_check(validate_pcx(write_le16(build_valid_v5_raw(s), 68, 3), 913), 37, 12);
fn t38(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 74, 1), 913), 38, 13);
fn t39(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 127, 255), 913), 39, 13);
fn t40(s:ints) -> ints = record_check(validate_pcx(build_valid_v3_4bpp(s), 135), 40, 14);
fn t41(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_rgb(s), 175), 41, 14);
fn t42(s:ints) -> ints = record_check(validate_pcx(w(build_valid_v5_raw(s), 100 + 144, 11), 913), 42, 15);
fn t43(s:ints) -> ints = record_check(validate_pcx(build_valid_v5_rle(s), 896), 43, 14);

fn run_a(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))))))));

fn run_b(s:ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s)))))))))))))));

fn run_c(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(w(s, 60, 0), 61, 0) in
  run_c(run_b(run_a(s0)));
