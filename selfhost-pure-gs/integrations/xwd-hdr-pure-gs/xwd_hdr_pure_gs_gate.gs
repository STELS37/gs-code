// Pure-GS zero-libc X11 Window Dump (.xwd) v7 100-byte BE header security guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be32_hi_set(s:ints, base:int, off:int) -> int =
  (r(s, base + off) >= 128) ? 1 : 0;

// Safe non-negative BE32 reader; callers guard high-bit (bit 31) via be32_hi_set.
fn be32(s:ints, base:int, off:int) -> int =
  let b0 = r(s, base + off) in
  let b1 = r(s, base + off + 1) in
  let b2 = r(s, base + off + 2) in
  let b3 = r(s, base + off + 3) in
  ((b0 * 256 + b1) * 256 + b2) * 256 + b3;

fn is_valid_unit(u:int) -> int =
  (u == 8 || u == 16 || u == 32) ? 1 : 0;

fn is_valid_bpp(bpp:int) -> int =
  (bpp == 1 || bpp == 4 || bpp == 8 || bpp == 16 || bpp == 24 || bpp == 32) ? 1 : 0;

// Validate XWD v7 header + color table + pixel buffer bounds.
// Input buffer sits at s[100 .. 100 + buf_len - 1].
// Status code stored at s[90]:
//   0 = OK
//   1 = buf_len < 100
//   2 = bit-31 set in key BE32 header field (header_size/ver/w/h/bpl/cmap/ncolors)
//   3 = header_size < 100 or header_size > buf_len
//   4 = file_version != 7
//   5 = bad pixmap_format (not 0/1/2)
//   6 = bad pixmap_depth (not 1..32)
//   7 = bad pixmap_width / pixmap_height (not 1..16384)
//   8 = bad byte_order (not 0/1)
//   9 = bad bitmap_unit (not 8/16/32)
//   10 = bad bitmap_bit_order (not 0/1)
//   11 = bad bitmap_pad (not 8/16/32)
//   12 = bad bits_per_pixel (not 1/4/8/16/24/32)
//   13 = bad bytes_per_line (<= 0 or too small for width * bpp)
//   14 = colormap_entries > 256
//   15 = ncolors > 256
//   16 = payload bounds overflow/truncation (header_size + ncolors*12 + bpl*height > buf_len)
fn validate_xwd(s:ints, buf_len:int) -> ints =
  let hi_bad =
    (be32_hi_set(s, 100, 0) == 1 ||
     be32_hi_set(s, 100, 4) == 1 ||
     be32_hi_set(s, 100, 16) == 1 ||
     be32_hi_set(s, 100, 20) == 1 ||
     be32_hi_set(s, 100, 48) == 1 ||
     be32_hi_set(s, 100, 72) == 1 ||
     be32_hi_set(s, 100, 76) == 1) ? 1 : 0 in
  let hsz = be32(s, 100, 0) in
  let ver = be32(s, 100, 4) in
  let fmt = be32(s, 100, 8) in
  let depth = be32(s, 100, 12) in
  let wd = be32(s, 100, 16) in
  let ht = be32(s, 100, 20) in
  let bo = be32(s, 100, 28) in
  let bunit = be32(s, 100, 32) in
  let bbo = be32(s, 100, 36) in
  let bpad = be32(s, 100, 40) in
  let bpp = be32(s, 100, 44) in
  let bpl = be32(s, 100, 48) in
  let cmap_e = be32(s, 100, 72) in
  let ncols = be32(s, 100, 76) in
  let bpl_bits_ok = (bpl > 0 && bpl <= 65536 && wd >= 1 && wd <= 16384 && bpp >= 1 && bpp <= 32 && bpl * 8 >= wd * bpp) ? 1 : 0 in
  let pix_bytes = bpl * ht in
  let cmap_bytes = ncols * 12 in
  let total_need = hsz + cmap_bytes + pix_bytes in
  let bounds_ok = (hi_bad == 0 && bpl <= 65536 && ht <= 16384 && ncols <= 256 && hsz <= buf_len && pix_bytes >= 0 && total_need >= hsz && total_need <= buf_len) ? 1 : 0 in
  let code =
    (buf_len < 100) ? 1 :
    (hi_bad == 1) ? 2 :
    (hsz < 100 || hsz > buf_len) ? 3 :
    (ver != 7) ? 4 :
    (fmt < 0 || fmt > 2) ? 5 :
    (depth < 1 || depth > 32) ? 6 :
    (wd < 1 || wd > 16384 || ht < 1 || ht > 16384) ? 7 :
    (bo != 0 && bo != 1) ? 8 :
    (is_valid_unit(bunit) == 0) ? 9 :
    (bbo != 0 && bbo != 1) ? 10 :
    (is_valid_unit(bpad) == 0) ? 11 :
    (is_valid_bpp(bpp) == 0) ? 12 :
    (bpl_bits_ok == 0) ? 13 :
    (cmap_e > 256) ? 14 :
    (ncols > 256) ? 15 :
    (bounds_ok == 0) ? 16 : 0 in
  w(s, 90, code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 256, s);

fn write_be32(s:ints, off:int, v:int) -> ints =
  let b3 = v % 256 in
  let v1 = v / 256 in
  let b2 = v1 % 256 in
  let v2 = v1 / 256 in
  let b1 = v2 % 256 in
  let b0 = (v2 / 256) % 256 in
  let s1 = w(s, 100 + off, b0) in
  let s2 = w(s1, 100 + off + 1, b1) in
  let s3 = w(s2, 100 + off + 2, b2) in
  w(s3, 100 + off + 3, b3);

fn __l_01(s:ints) -> ints = write_be32(s, 0, 100);
fn __l_02(s:ints) -> ints = write_be32(s, 4, 7);
fn __l_03(s:ints) -> ints = write_be32(s, 8, 2);
fn __l_04(s:ints) -> ints = write_be32(s, 12, 24);
fn __l_05(s:ints) -> ints = write_be32(s, 16, 4);
fn __l_06(s:ints) -> ints = write_be32(s, 20, 4);
fn __l_07(s:ints) -> ints = write_be32(s, 28, 1);
fn __l_08(s:ints) -> ints = write_be32(s, 32, 32);
fn __l_09(s:ints) -> ints = write_be32(s, 36, 1);
fn __l_10(s:ints) -> ints = write_be32(s, 40, 32);
fn __l_11(s:ints) -> ints = write_be32(s, 44, 32);
fn __l_12(s:ints) -> ints = write_be32(s, 48, 16);
fn __l_13(s:ints) -> ints = write_be32(s, 72, 0);
fn __l_14(s:ints) -> ints = write_be32(s, 76, 0);

// Valid base: 100B header + 4*16 = 64B pixels = 164B.
fn build_valid_xwd(s:ints) -> ints =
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
  let s14 = __l_13(s13) in
  __l_14(s14);

fn build_valid_with_cmap(s:ints) -> ints =
  let s1 = build_valid_xwd(s) in
  let s2 = write_be32(s1, 72, 4) in
  write_be32(s2, 76, 4);

fn rec_chk(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

// Positive checks (0..11)
fn t00(s:ints) -> ints = rec_chk(validate_xwd(build_valid_xwd(s), 164), 0, 0);
fn t01(s:ints) -> ints = rec_chk(validate_xwd(build_valid_with_cmap(s), 212), 1, 0);
fn t02(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 0, 108), 172), 2, 0);
fn t03(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 8, 0), 164), 3, 0);
fn t04(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 8, 1), 164), 4, 0);
fn t05(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 12, 1), 164), 5, 0);
fn t06(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 12, 32), 164), 6, 0);
fn t07(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 28, 0), 164), 7, 0);
fn t08(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 32, 8), 164), 8, 0);
fn t09(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 32, 16), 164), 9, 0);
fn t10(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 36, 0), 164), 10, 0);
fn t11(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 44, 24), 164), 11, 0);

// Negative checks: buf_len / bit-31 / header_size / version (12..21)
fn t12(s:ints) -> ints = rec_chk(validate_xwd(build_valid_xwd(s), 99), 12, 1);
fn t13(s:ints) -> ints = rec_chk(validate_xwd(build_valid_xwd(s), 0), 13, 1);
fn t14(s:ints) -> ints = rec_chk(validate_xwd(w(build_valid_xwd(s), 100 + 0, 128), 164), 14, 2);
fn t15(s:ints) -> ints = rec_chk(validate_xwd(w(build_valid_xwd(s), 100 + 16, 128), 164), 15, 2);
fn t16(s:ints) -> ints = rec_chk(validate_xwd(w(build_valid_xwd(s), 100 + 48, 255), 164), 16, 2);
fn t17(s:ints) -> ints = rec_chk(validate_xwd(w(build_valid_xwd(s), 100 + 76, 128), 164), 17, 2);
fn t18(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 0, 99), 164), 18, 3);
fn t19(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 0, 200), 164), 19, 3);
fn t20(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 4, 6), 164), 20, 4);
fn t21(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 4, 8), 164), 21, 4);

// Negative checks: format / depth / width / height (22..29)
fn t22(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 8, 3), 164), 22, 5);
fn t23(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 12, 0), 164), 23, 6);
fn t24(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 12, 33), 164), 24, 6);
fn t25(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 16, 0), 164), 25, 7);
fn t26(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 16, 16385), 164), 26, 7);
fn t27(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 20, 0), 164), 27, 7);
fn t28(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 20, 16385), 164), 28, 7);
fn t29(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 28, 2), 164), 29, 8);

// Negative checks: unit / bit_order / pad / bpp / bpl / cmap / ncolors / bounds (30..43)
fn t30(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 32, 24), 164), 30, 9);
fn t31(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 36, 2), 164), 31, 10);
fn t32(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 40, 12), 164), 32, 11);
fn t33(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 40, 64), 164), 33, 11);
fn t34(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 44, 0), 164), 34, 12);
fn t35(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 44, 15), 164), 35, 12);
fn t36(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 48, 0), 164), 36, 13);
fn t37(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 48, 12), 164), 37, 13);
fn t38(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 72, 257), 164), 38, 14);
fn t39(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 76, 257), 164), 39, 15);
fn t40(s:ints) -> ints = rec_chk(validate_xwd(build_valid_xwd(s), 163), 40, 16);
fn t41(s:ints) -> ints = rec_chk(validate_xwd(build_valid_with_cmap(s), 211), 41, 16);
fn t42(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 44, 8), 164), 42, 0);
fn t43(s:ints) -> ints = rec_chk(validate_xwd(write_be32(build_valid_xwd(s), 44, 1), 164), 43, 0);

fn run_a(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))))))));

fn run_b(s:ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s)))))))))))))));

fn run_c(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(w(s, 60, 0), 61, 0) in
  run_c(run_b(run_a(s0)));
