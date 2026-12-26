// bmp_dib_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc BMP / DIB framing & anti-bomb gate.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..511]      : BMP byte buffer (1 byte per cell, 0..255)
//   s[1024..1039]  : registers:
//     1024=err, 1025=dib_size, 1026=width, 1027=abs_height, 1028=top_down,
//     1029=bpp, 1030=compression, 1031=stride, 1032=pixel_offset, 1033=planes,
//     1034=pixel_bytes, 1035=image_size
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    file_hdr_ok, dib_ok, bounds_ok, magic)
//                    magic = 1112363076 (0x424D5044 "BMPD")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 256), 1024, 16);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

fn set_err(s:ints, code:int) -> ints = w(s, 1024, code);

// ---------------------------------------------------------------------------
// 1. Safe little-endian readers (zero bit-31 signed shifts)
// ---------------------------------------------------------------------------
fn le16(s:ints, o:int) -> int =
  (r(s, o) & 255) + (r(s, o + 1) & 255) * 256;

// Check if LE32 at o fits in non-negative 0..1073741823 (no bit 30/31)
fn le32_hi_neg(s:ints, o:int) -> int = (r(s, o + 3) & 255) >= 128 ? 1 : 0;

// Safe unsigned LE32 when hi byte < 64 (max 1,073,741,823), else -1
fn le32_safe_pos(s:ints, o:int) -> int =
  let b3 = r(s, o + 3) & 255 in
  b3 >= 64 ? -1 :
  (r(s, o) & 255) + (r(s, o + 1) & 255) * 256 + (r(s, o + 2) & 255) * 65536 + b3 * 16777216;

// Safe abs(signed LE32) bounded to 0..16384; returns -1 if out of range / INT32_MIN
fn le32_abs_dim(s:ints, o:int) -> int =
  let b0 = r(s, o) & 255 in
  let b1 = r(s, o + 1) & 255 in
  let b2 = r(s, o + 2) & 255 in
  let b3 = r(s, o + 3) & 255 in
  b3 < 128 ?
    ((b3 != 0 || b2 != 0) ? -1 : b0 + b1 * 256) :
    ((b3 != 255 || b2 != 255) ? -1 : (255 - b0) + (255 - b1) * 256 + 1);

fn w16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, v & 255), o + 1, (v >> 8) & 255);

fn w32_pos(s:ints, o:int, v:int) -> ints =
  w(w(w(w(s, o, v & 255), o + 1, (v >> 8) & 255), o + 2, (v >> 16) & 255), o + 3, (v >> 24) & 63);

// ---------------------------------------------------------------------------
// 2. Allowlist helpers
// ---------------------------------------------------------------------------
fn is_valid_dib_size(sz:int) -> int =
  (sz == 12 || sz == 40 || sz == 108 || sz == 124) ? 1 : 0;

fn is_valid_bpp(bpp:int) -> int =
  (bpp == 1 || bpp == 4 || bpp == 8 || bpp == 16 || bpp == 24 || bpp == 32) ? 1 : 0;

// ---------------------------------------------------------------------------
// 3. BMP / DIB Validator
// ---------------------------------------------------------------------------
fn check_pixel_bounds(s:ints, buf_len:int, off:int, dib:int, width:int, abs_h:int, top_down:int, planes:int, bpp:int, comp:int, img_sz:int) -> ints =
  planes != 1 ? set_err(s, 8) :
  is_valid_bpp(bpp) == 0 ? set_err(s, 9) :
  (comp != 0 && comp != 3) ? set_err(s, 10) :
  (comp == 3 && (bpp != 16 && bpp != 32)) ? set_err(s, 15) :
  (comp == 3 && dib == 40 && off < 66) ? set_err(s, 16) :
  (width < 1 || width > 16384) ? set_err(s, 11) :
  (abs_h < 1 || abs_h > 16384) ? set_err(s, 12) :
  let stride = (((width * bpp) + 31) / 32) * 4 in
  let avail = buf_len - off in
  (stride < 4 || avail <= 0 || abs_h > avail / stride) ? set_err(s, 13) :
  let pbytes = stride * abs_h in
  (img_sz < 0 || (img_sz != 0 && (img_sz < pbytes || img_sz > avail))) ? set_err(s, 14) :
  w(w(w(w(w(w(w(w(w(w(s,
    1025, dib), 1026, width), 1027, abs_h), 1028, top_down),
    1029, bpp), 1030, comp), 1031, stride), 1032, off),
    1033, planes), 1034, pbytes);

fn validate_dib_core(s:ints, buf_len:int, off:int) -> ints =
  let width = le16(s, 18) in
  let height = le16(s, 20) in
  let planes = le16(s, 22) in
  let bpp = le16(s, 24) in
  check_pixel_bounds(s, buf_len, off, 12, width, height, 0, planes, bpp, 0, 0);

fn validate_dib_info(s:ints, buf_len:int, off:int, dib:int) -> ints =
  let w_neg = le32_hi_neg(s, 18) in
  w_neg == 1 ? set_err(s, 11) :
  let width = le32_abs_dim(s, 18) in
  width < 0 ? set_err(s, 11) :
  let top_down = le32_hi_neg(s, 22) in
  let abs_h = le32_abs_dim(s, 22) in
  abs_h < 0 ? set_err(s, 12) :
  let planes = le16(s, 26) in
  let bpp = le16(s, 28) in
  let comp = le32_safe_pos(s, 30) in
  comp < 0 ? set_err(s, 10) :
  let img_sz = le32_safe_pos(s, 34) in
  img_sz < 0 ? set_err(s, 14) :
  check_pixel_bounds(w(s, 1035, img_sz), buf_len, off, dib, width, abs_h, top_down, planes, bpp, comp, img_sz);

fn validate_bmp(s:ints, buf_len:int) -> ints =
  let sr = zero_range(s, 1024, 16) in
  buf_len < 14 ? set_err(sr, 1) :
  (r(sr, 0) != 66 || r(sr, 1) != 77) ? set_err(sr, 2) :
  let fsz = le32_safe_pos(sr, 2) in
  (fsz < 0 || fsz != buf_len) ? set_err(sr, 3) :
  (le16(sr, 6) != 0 || le16(sr, 8) != 0) ? set_err(sr, 4) :
  let off = le32_safe_pos(sr, 10) in
  buf_len < 18 ? set_err(sr, 6) :
  let dib = le32_safe_pos(sr, 14) in
  is_valid_dib_size(dib) == 0 ? set_err(sr, 5) :
  buf_len < 14 + dib ? set_err(sr, 6) :
  (off < 14 + dib || off >= buf_len) ? set_err(sr, 7) :
  dib == 12 ? validate_dib_core(sr, buf_len, off) :
  validate_dib_info(sr, buf_len, off, dib);

// ---------------------------------------------------------------------------
// 4. Compact Builders
// ---------------------------------------------------------------------------
// Standard 40-byte BITMAPINFOHEADER BMP: default 1x1 24bpp (54 + 4 = 58B)
fn mk_bmp40(s:ints, total:int, off:int, width:int, height_pos:int, bpp:int, comp:int, img_sz:int) -> ints =
  let s1 = w(w(reset_io(s), 0, 66), 1, 77) in
  let s2 = w32_pos(w16(w16(w32_pos(s1, 2, total), 6, 0), 8, 0), 10, off) in
  let s3 = w32_pos(w32_pos(w32_pos(s2, 14, 40), 18, width), 22, height_pos) in
  w32_pos(w32_pos(w16(w16(s3, 26, 1), 28, bpp), 30, comp), 34, img_sz);

// 12-byte BITMAPCOREHEADER BMP: 2x2 24bpp (26 + 16 = 42B)
fn mk_bmp12(s:ints, total:int, off:int, width:int, height:int, bpp:int) -> ints =
  let s1 = w(w(reset_io(s), 0, 66), 1, 77) in
  let s2 = w32_pos(w16(w16(w32_pos(s1, 2, total), 6, 0), 8, 0), 10, off) in
  w16(w16(w16(w16(w32_pos(s2, 14, 12), 18, width), 20, height), 22, 1), 24, bpp);

// Write signed negative LE32 at o for small magnitude m (1..16384): -m
fn w32_neg(s:ints, o:int, m:int) -> ints =
  let v = 65536 - m in
  w(w(w(w(s, o, v & 255), o + 1, (v >> 8) & 255), o + 2, 255), o + 3, 255);

// ---------------------------------------------------------------------------
// 5. Test Suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A: File header framing & DIB size allowlist (1..10)
fn run_c1_c10(s:ints) -> ints =
  let c1 = chk(validate_bmp(mk_bmp40(s, 58, 54, 1, 1, 24, 0, 4), 58), 1, 1024, 0) in
  let c2 = chk(c1, 2, 1031, 4) in
  let c3 = chk(validate_bmp(mk_bmp12(c2, 42, 26, 2, 2, 24), 42), 3, 1024, 0) in
  let c4 = chk(c3, 4, 1031, 8) in
  let c5 = chk(validate_bmp(reset_io(c4), 10), 5, 1024, 1) in
  let c6 = chk(validate_bmp(w(mk_bmp40(c5, 58, 54, 1, 1, 24, 0, 4), 0, 88), 58), 6, 1024, 2) in
  let c7 = chk(validate_bmp(mk_bmp40(c6, 60, 54, 1, 1, 24, 0, 4), 58), 7, 1024, 3) in
  let c8 = chk(validate_bmp(w16(mk_bmp40(c7, 58, 54, 1, 1, 24, 0, 4), 6, 1), 58), 8, 1024, 4) in
  let c9 = chk(validate_bmp(w16(mk_bmp40(c8, 58, 54, 1, 1, 24, 0, 4), 8, 2), 58), 9, 1024, 4) in
  chk(validate_bmp(w32_pos(mk_bmp40(c9, 58, 54, 1, 1, 24, 0, 4), 14, 64), 58), 10, 1024, 5);

// Group B: V4 (108B), V5 (124B), offset & truncation guards (11..18)
fn run_c11_c18(s:ints) -> ints =
  let c11 = chk(validate_bmp(w32_pos(mk_bmp40(s, 126, 122, 1, 1, 32, 0, 4), 14, 108), 126), 11, 1024, 0) in
  let c12 = chk(c11, 12, 1025, 108) in
  let c13 = chk(validate_bmp(w32_pos(mk_bmp40(c12, 142, 138, 1, 1, 32, 0, 4), 14, 124), 142), 13, 1024, 0) in
  let c14 = chk(c13, 14, 1025, 124) in
  let c15 = chk(validate_bmp(mk_bmp40(c14, 30, 54, 1, 1, 24, 0, 4), 30), 15, 1024, 6) in
  let c16 = chk(validate_bmp(mk_bmp40(c15, 58, 53, 1, 1, 24, 0, 4), 58), 16, 1024, 7) in
  let c17 = chk(validate_bmp(mk_bmp40(c16, 58, 58, 1, 1, 24, 0, 4), 58), 17, 1024, 7) in
  chk(validate_bmp(mk_bmp40(c17, 16, 54, 1, 1, 24, 0, 4), 16), 18, 1024, 6);

// Group C: Planes, bpp allowlist, compression allowlist (19..28)
fn run_c19_c28(s:ints) -> ints =
  let c19 = chk(validate_bmp(w16(mk_bmp40(s, 58, 54, 1, 1, 24, 0, 4), 26, 2), 58), 19, 1024, 8) in
  let c20 = chk(validate_bmp(mk_bmp40(c19, 58, 54, 1, 1, 1, 0, 4), 58), 20, 1024, 0) in
  let c21 = chk(validate_bmp(mk_bmp40(c20, 58, 54, 1, 1, 4, 0, 4), 58), 21, 1024, 0) in
  let c22 = chk(validate_bmp(mk_bmp40(c21, 58, 54, 1, 1, 8, 0, 4), 58), 22, 1024, 0) in
  let c23 = chk(validate_bmp(mk_bmp40(c22, 58, 54, 1, 1, 16, 0, 4), 58), 23, 1024, 0) in
  let c24 = chk(validate_bmp(mk_bmp40(c23, 58, 54, 1, 1, 32, 0, 4), 58), 24, 1024, 0) in
  let c25 = chk(validate_bmp(mk_bmp40(c24, 58, 54, 1, 1, 12, 0, 4), 58), 25, 1024, 9) in
  let c26 = chk(validate_bmp(mk_bmp40(c25, 58, 54, 1, 1, 24, 1, 4), 58), 26, 1024, 10) in
  let c27 = chk(validate_bmp(mk_bmp40(c26, 70, 66, 1, 1, 32, 3, 4), 70), 27, 1024, 0) in
  chk(validate_bmp(mk_bmp40(c27, 70, 66, 1, 1, 24, 3, 4), 70), 28, 1024, 15);

// Group D: Top-down negative height, dimensions, row stride, BI_BITFIELDS masks (29..36)
fn run_c29_c36(s:ints) -> ints =
  // 29: Valid top-down BMP (height = -2, 1x2 24bpp => stride=4, pixel_bytes=8)
  let c29 = chk(validate_bmp(w32_neg(mk_bmp40(s, 62, 54, 1, 0, 24, 0, 8), 22, 2), 62), 29, 1024, 0) in
  // 30: Verify top_down == 1 and abs_height == 2
  let c30 = chk(chk(c29, 30, 1028, 1), 31, 1027, 2) in
  // 32: Negative width rejected
  let c32 = chk(validate_bmp(w32_neg(mk_bmp40(c30, 58, 54, 0, 1, 24, 0, 4), 18, 1), 58), 32, 1024, 11) in
  // 33: Zero width rejected
  let c33 = chk(validate_bmp(mk_bmp40(c32, 58, 54, 0, 1, 24, 0, 4), 58), 33, 1024, 11) in
  // 34: Width > 16384 rejected (anti-bomb)
  let c34 = chk(validate_bmp(mk_bmp40(c33, 58, 54, 16385, 1, 24, 0, 4), 58), 34, 1024, 11) in
  // 35: Zero height rejected
  let c35 = chk(validate_bmp(mk_bmp40(c34, 58, 54, 1, 0, 24, 0, 4), 58), 35, 1024, 12) in
  // 36: Height > 16384 rejected (anti-bomb)
  chk(validate_bmp(mk_bmp40(c35, 58, 54, 1, 16385, 24, 0, 4), 58), 36, 1024, 12);

// Group E: Anti-bomb stride/pixel overflow, image_size, BITFIELDS mask truncation (37..42)
fn run_c37_c42(s:ints) -> ints =
  // 37: INT32_MIN height rejected (0x80000000)
  let s37 = w(w(w(w(mk_bmp40(s, 58, 54, 1, 0, 24, 0, 4), 22, 0), 23, 0), 24, 0), 25, 128) in
  let c37 = chk(validate_bmp(s37, 58), 37, 1024, 12) in
  // 38: Truncated pixel data (declared 2x2 24bpp needs 16B, only 15B present)
  let c38 = chk(validate_bmp(mk_bmp40(c37, 69, 54, 2, 2, 24, 0, 0), 69), 38, 1024, 13) in
  // 39: Anti-bomb 16384x16384 32bpp in 58B buffer
  let c39 = chk(validate_bmp(mk_bmp40(c38, 58, 54, 16384, 16384, 32, 0, 0), 58), 39, 1024, 13) in
  // 40: Inconsistent image_size (too small)
  let c40 = chk(validate_bmp(mk_bmp40(c39, 70, 54, 2, 2, 24, 0, 8), 70), 40, 1024, 14) in
  // 41: BI_BITFIELDS on dib_size=40 with truncated mask area (offset=54 < 66)
  let c41 = chk(validate_bmp(mk_bmp40(c40, 58, 54, 1, 1, 32, 3, 4), 58), 41, 1024, 16) in
  // 42: Exact 3x1 24bpp row-stride padding check (3*3=9 -> padded to 12)
  let c42 = chk(validate_bmp(mk_bmp40(c41, 66, 54, 3, 1, 24, 0, 0), 66), 42, 1031, 12) in
  c42;

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1112363076);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c37_c42(run_c29_c36(run_c19_c28(run_c11_c18(run_c1_c10(zero_range(s, 7936, 50)))))), 0));
