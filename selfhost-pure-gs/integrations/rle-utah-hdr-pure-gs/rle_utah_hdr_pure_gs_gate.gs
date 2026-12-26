// Standalone Pure-GS Zero-Libc Utah Raster Toolkit RLE (.rle) Header Guard Gate
//
// URT RLE header framing (15-byte+ Little-Endian):
//   0..1  (2B): LE16 magic == 0xCC52 (bytes: 0x52, 0xCC)
//   2..3  (2B): LE16 xpos
//   4..5  (2B): LE16 ypos
//   6..7  (2B): LE16 xsize (1..16384 anti-bomb)
//   8..9  (2B): LE16 ysize (1..16384 anti-bomb)
//   10    (1B): flags (defined low bits 0x0F; bit 0x08 = H_COMMENT; reject 0xF0)
//   11    (1B): ncolors (1..4)
//   12    (1B): pixelbits (== 8)
//   13    (1B): ncmap (0..4)
//   14    (1B): cmaplen (0..8)
//   colormap:   (2^cmaplen) * ncmap * 2 bytes at offset 15; must fit in buf_len
//   comment:    if flags & 0x08, LE16 cmt_len (<= 256) at 15 + cmap_bytes,
//               even-padded to cmt_len + (cmt_len & 1), printable ASCII or NUL.
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (21)
//   s[16005] = group_b_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1380730161 = 0x524C4531 "RLE1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..7], input bytes at s[64..575]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_XSIZE,
//               4=BAD_YSIZE, 5=BAD_FLAGS, 6=BAD_NCOLORS, 7=BAD_PIXELBITS,
//               8=BAD_NCMAP, 9=BAD_CMAPLEN, 10=CMAP_TRUNC,
//               11=CMT_TRUNC, 12=CMT_BAD_CHAR)
//   s[2] = cmt_start (offset in buf)
//   s[3] = cmt_len
//   s[4] = cmt_bad

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn w_le16(s:ints, off:int, val:int) -> ints =
  bset(bset(s, off, val & 255), off + 1, (val / 256) & 255);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 512, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn rd_le16(s:ints, off:int) -> int =
  ints_get(s, 64 + off, 0) + ints_get(s, 64 + off + 1, 0) * 256;

fn pow2(n:int) -> int =
  n == 0 ? 1 :
  n == 1 ? 2 :
  n == 2 ? 4 :
  n == 3 ? 8 :
  n == 4 ? 16 :
  n == 5 ? 32 :
  n == 6 ? 64 :
  n == 7 ? 128 :
  n == 8 ? 256 : 0;

fn cmt_step(s:ints, i:int) -> ints =
  let start = ints_get(s, 2, 0) in
  let clen = ints_get(s, 3, 0) in
  let bad = ints_get(s, 4, 0) in
  let b = i < clen ? ints_get(s, 64 + start + i, 0) : 0 in
  let ok = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0 in
  ints_set(s, 4, (i < clen && ok == 0) ? 1 : bad);

fn check_comment(s:ints, buf_len:int, cmt_off:int) -> ints =
  let clen = (cmt_off + 2 <= buf_len && cmt_off <= 510) ? rd_le16(s, cmt_off) : 0 in
  let cpad = clen + (clen & 1) in
  let trunc_err = (cmt_off + 2 > buf_len || clen > 256 || cmt_off + 2 + cpad > buf_len) ? 1 : 0 in
  let s1 = ints_set(ints_set(ints_set(s, 2, cmt_off + 2), 3, clen), 4, 0) in
  trunc_err == 1 ? fail_with(s1, 11) :
  let s2 = iterate(cmt_step, clen, s1) in
  ints_get(s2, 4, 0) == 1 ? fail_with(s2, 12) : s2;

fn validate_after_hdr(s:ints, buf_len:int, cmap_bytes:int, has_cmt:int) -> ints =
  let cmt_off = 15 + cmap_bytes in
  cmt_off > buf_len ? fail_with(s, 10) :
  has_cmt == 0 ? s :
  check_comment(s, buf_len, cmt_off);

fn validate_hdr(s:ints, buf_len:int) -> ints =
  let b0 = ints_get(s, 64, 0) in
  let b1 = ints_get(s, 65, 0) in
  let xsz = rd_le16(s, 6) in
  let ysz = rd_le16(s, 8) in
  let flags = ints_get(s, 74, 0) in
  let ncolors = ints_get(s, 75, 0) in
  let pbits = ints_get(s, 76, 0) in
  let ncmap = ints_get(s, 77, 0) in
  let cmaplen = ints_get(s, 78, 0) in
  let err =
    (b0 != 82 || b1 != 204) ? 2 :
    (xsz < 1 || xsz > 16384) ? 3 :
    (ysz < 1 || ysz > 16384) ? 4 :
    (flags & 240) != 0 ? 5 :
    (ncolors < 1 || ncolors > 4) ? 6 :
    pbits != 8 ? 7 :
    ncmap > 4 ? 8 :
    cmaplen > 8 ? 9 : 0 in
  let cmap_bytes = (ncmap <= 4 && cmaplen <= 8) ? (pow2(cmaplen) * ncmap * 2) : 0 in
  let has_cmt = (flags & 8) != 0 ? 1 : 0 in
  err != 0 ? fail_with(s, err) : validate_after_hdr(s, buf_len, cmap_bytes, has_cmt);

fn parse_rle(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  buf_len < 15 ? fail_with(s1, 1) : validate_hdr(s1, buf_len);

fn std_rle_hdr(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = bset(bset(s1, 0, 82), 1, 204) in  // magic = 0xCC52
  let s3 = w_le16(s2, 2, 0) in               // xpos = 0
  let s4 = w_le16(s3, 4, 0) in               // ypos = 0
  let s5 = w_le16(s4, 6, 320) in             // xsize = 320
  let s6 = w_le16(s5, 8, 240) in             // ysize = 240
  let s7 = bset(s6, 10, 0) in                // flags = 0
  let s8 = bset(s7, 11, 3) in                // ncolors = 3
  let s9 = bset(s8, 12, 8) in                // pixelbits = 8
  let s10 = bset(s9, 13, 0) in               // ncmap = 0
  bset(s10, 14, 0);                          // cmaplen = 0

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Magic, Dimensions, Flags, ncolors (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_rle(std_rle_hdr(s), 15), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_rle(std_rle_hdr(s), 0), 1, 1);
fn t03(s:ints) -> ints = expect_err(parse_rle(std_rle_hdr(s), 14), 2, 1);
fn t04(s:ints) -> ints = expect_err(parse_rle(std_rle_hdr(s), 64), 3, 0);
fn t05(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 0, 83), 15), 4, 2);
fn t06(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 1, 205), 15), 5, 2);
fn t07(s:ints) -> ints = expect_err(parse_rle(bset(bset(std_rle_hdr(s), 0, 204), 1, 82), 15), 6, 2);
fn t08(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 6, 0), 15), 7, 3);
fn t09(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 6, 1), 15), 8, 0);
fn t10(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 6, 16384), 15), 9, 0);
fn t11(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 6, 16385), 15), 10, 3);
fn t12(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 8, 0), 15), 11, 4);
fn t13(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 8, 1), 15), 12, 0);
fn t14(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 8, 16384), 15), 13, 0);
fn t15(s:ints) -> ints = expect_err(parse_rle(w_le16(std_rle_hdr(s), 8, 16385), 15), 14, 4);
fn t16(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 10, 7), 15), 15, 0);
fn t17(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 10, 16), 15), 16, 5);
fn t18(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 10, 128), 15), 17, 5);
fn t19(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 11, 0), 15), 18, 6);
fn t20(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 11, 4), 15), 19, 0);
fn t21(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 11, 5), 15), 20, 6);

// Group B: pixelbits, Colormap, Comment Block & ASCII Guard (21 checks: idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 12, 4), 15), 21, 7);
fn t23(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 12, 16), 15), 22, 7);
fn t24(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 13, 5), 15), 23, 8);
fn t25(s:ints) -> ints = expect_err(parse_rle(bset(std_rle_hdr(s), 14, 9), 15), 24, 9);
fn t26(s:ints) -> ints =
  expect_err(parse_rle(bset(bset(std_rle_hdr(s), 13, 3), 14, 2), 39), 25, 0);
fn t27(s:ints) -> ints =
  expect_err(parse_rle(bset(bset(std_rle_hdr(s), 13, 3), 14, 2), 38), 26, 10);
fn t28(s:ints) -> ints =
  expect_err(parse_rle(bset(bset(std_rle_hdr(s), 13, 4), 14, 8), 2063), 27, 0);
fn t29(s:ints) -> ints =
  expect_err(parse_rle(bset(bset(std_rle_hdr(s), 13, 4), 14, 8), 2062), 28, 10);
fn t30(s:ints) -> ints =
  expect_err(parse_rle(bset(bset(std_rle_hdr(s), 13, 0), 14, 8), 15), 29, 0);
fn t31(s:ints) -> ints =
  expect_err(parse_rle(bset(std_rle_hdr(s), 10, 8), 16), 30, 11);
fn t32(s:ints) -> ints =
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 0) in
  expect_err(parse_rle(s1, 17), 31, 0);
fn t33(s:ints) -> ints =
  // Even comment len=4: "TEST"
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 4) in
  let s2 = bset(bset(bset(bset(s1, 17, 84), 18, 69), 19, 83), 20, 84) in
  expect_err(parse_rle(s2, 21), 32, 0);
fn t34(s:ints) -> ints =
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 4) in
  expect_err(parse_rle(s1, 20), 33, 11);
fn t35(s:ints) -> ints =
  // Odd comment len=3: "ABC" padded to 4
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 3) in
  let s2 = bset(bset(bset(s1, 17, 65), 18, 66), 19, 67) in
  expect_err(parse_rle(s2, 21), 34, 0);
fn t36(s:ints) -> ints =
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 3) in
  expect_err(parse_rle(s1, 20), 35, 11);
fn t37(s:ints) -> ints =
  // NUL inside comment allowed
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 4) in
  let s2 = bset(bset(bset(bset(s1, 17, 65), 18, 0), 19, 66), 20, 0) in
  expect_err(parse_rle(s2, 21), 36, 0);
fn t38(s:ints) -> ints =
  // Control byte 0x07 inside comment
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 2) in
  let s2 = bset(bset(s1, 17, 65), 18, 7) in
  expect_err(parse_rle(s2, 19), 37, 12);
fn t39(s:ints) -> ints =
  // DEL byte 0x7F inside comment
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 2) in
  let s2 = bset(bset(s1, 17, 65), 18, 127) in
  expect_err(parse_rle(s2, 19), 38, 12);
fn t40(s:ints) -> ints =
  // High byte 0x80 inside comment
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 2) in
  let s2 = bset(bset(s1, 17, 65), 18, 128) in
  expect_err(parse_rle(s2, 19), 39, 12);
fn t41(s:ints) -> ints =
  // Comment len=257 (over cap 256)
  let s1 = w_le16(bset(std_rle_hdr(s), 10, 8), 15, 257) in
  expect_err(parse_rle(s1, 400), 40, 11);
fn t42(s:ints) -> ints =
  // Colormap (ncmap=1, cmaplen=2 -> 8B at 15..22) + comment (len=2 "HI" at 23..26)
  let s1 = bset(bset(bset(std_rle_hdr(s), 10, 8), 13, 1), 14, 2) in
  let s2 = bset(bset(w_le16(s1, 23, 2), 25, 72), 26, 73) in
  expect_err(parse_rle(s2, 27), 41, 0);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1380730161);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
