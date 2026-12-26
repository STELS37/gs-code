// Apple ProRes "icpf" frame header & picture header geometry/chroma validator
// (Pure-GS zero-libc S1).
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated buffer (buf_len < 28)
//   2 = invalid frame_size (bit-31 overflow, < 28, or > buf_len)
//   3 = invalid 4-byte ASCII magic (expected "icpf")
//   4 = invalid header_size (< 20 or > frame_size - 8)
//   5 = invalid version (expected 0 or 1)
//   6 = non-printable ASCII byte in encoder_id (bytes 12..15)
//   7 = invalid dimensions (width or height not in 1..16384)
//   8 = invalid chroma_format (top 2 bits of byte 20 not in {2, 3})
//   9 = invalid interlace_mode (bits 3..2 of byte 20 not in {0, 1, 2})

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16(s:ints, i:int) -> int = (r(s, i) & 255) * 256 + (r(s, i + 1) & 255);
fn be32_hi_neg(s:ints, i:int) -> int = (((r(s, i) & 255) & 128) != 0) ? 1 : 0;
fn be32_s(s:ints, i:int) -> int =
  (r(s, i) & 255) * 16777216 + (r(s, i + 1) & 255) * 65536 + (r(s, i + 2) & 255) * 256 + (r(s, i + 3) & 255);

fn set_err(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);
fn set_ok(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);

fn printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn enc_ok(s:ints) -> int =
  (printable(r(s, 12) & 255) == 1 && printable(r(s, 13) & 255) == 1 &&
   printable(r(s, 14) & 255) == 1 && printable(r(s, 15) & 255) == 1) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((r(s, 4) & 255) == 105 && (r(s, 5) & 255) == 99 &&
   (r(s, 6) & 255) == 112 && (r(s, 7) & 255) == 102) ? 1 : 0;

fn dims_ok(s:ints) -> int =
  (be16(s, 16) >= 1 && be16(s, 16) <= 16384 &&
   be16(s, 18) >= 1 && be16(s, 18) <= 16384) ? 1 : 0;

fn chroma_fmt(s:ints) -> int = ((r(s, 20) & 255) / 64) & 3;
fn interlace(s:ints) -> int = ((r(s, 20) & 255) / 4) & 3;

fn check_flags(s:ints) -> ints =
  (chroma_fmt(s) != 2 && chroma_fmt(s) != 3) ? set_err(s, 8) :
  (interlace(s) == 3) ? set_err(s, 9) :
  set_ok(s);

fn check_body(s:ints) -> ints =
  (be16(s, 10) != 0 && be16(s, 10) != 1) ? set_err(s, 5) :
  (enc_ok(s) == 0) ? set_err(s, 6) :
  (dims_ok(s) == 0) ? set_err(s, 7) :
  check_flags(s);

fn check_hdr_sz(s:ints, fsz:int) -> ints =
  (be16(s, 8) < 20 || be16(s, 8) > (fsz - 8)) ? set_err(s, 4) :
  check_body(s);

fn check_magic(s:ints, fsz:int) -> ints =
  (magic_ok(s) == 0) ? set_err(s, 3) :
  check_hdr_sz(s, fsz);

fn check_fsz(s:ints, buf_len:int) -> ints =
  (be32_hi_neg(s, 0) != 0) ? set_err(s, 2) :
  (be32_s(s, 0) < 28 || be32_s(s, 0) > buf_len) ? set_err(s, 2) :
  check_magic(s, be32_s(s, 0));

fn parse_prores(s:ints, buf_len:int) -> ints =
  (buf_len < 28) ? set_err(s, 1) :
  check_fsz(s, buf_len);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 64, s);

fn put_be16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v / 256) & 255), off + 1, v & 255);

fn put_be32(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v / 16777216) & 255), off + 1, (v / 65536) & 255),
      off + 2, (v / 256) & 255), off + 3, v & 255);

fn put_magic(s:ints) -> ints =
  w(w(w(w(s, 4, 105), 5, 99), 6, 112), 7, 102);

fn put_enc(s:ints, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, 12, a), 13, b), 14, c), 15, d);

fn put_meta(s:ints, flags:int, ar_fr:int, pri:int, tr:int, mat:int, alpha:int) -> ints =
  w(w(w(w(w(w(s, 20, flags), 21, ar_fr), 22, pri), 23, tr), 24, mat), 25, alpha);

// Valid default template: frame_size=28, magic="icpf", hdr_size=20, ver=0,
// enc="appl", 1920x1080, chroma=2 (0x80), interlace=0, ar/fr=0x11, BT.709, alpha=0
fn tpl(s:ints) -> ints =
  put_meta(
    put_be16(
      put_be16(
        put_enc(
          put_be16(
            put_be16(
              put_magic(
                put_be32(clr(s), 0, 28)
              ),
              8, 20),
            10, 0),
          97, 112, 112, 108),
        16, 1920),
      18, 1080),
    128, 17, 1, 1, 1, 0);

fn rec(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

// --- Group A: 16 vectors (framing, frame_size, magic, header_size, version) ---
fn t00(s:ints) -> ints = rec(parse_prores(tpl(s), 28), 0, 1, 0);
fn t01(s:ints) -> ints =
  rec(parse_prores(put_meta(put_be16(put_be16(put_be16(put_be16(put_be32(tpl(s), 0, 36), 8, 28), 10, 1), 16, 3840), 18, 2160), 192, 17, 1, 1, 1, 0), 36), 1, 1, 0);
fn t02(s:ints) -> ints = rec(parse_prores(w(put_be16(put_be16(tpl(s), 16, 1280), 18, 720), 20, 132), 28), 2, 1, 0);
fn t03(s:ints) -> ints = rec(parse_prores(w(put_be16(put_be16(tpl(s), 16, 720), 18, 480), 20, 136), 28), 3, 1, 0);
fn t04(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 10, 1), 64), 4, 1, 0);
fn t05(s:ints) -> ints = rec(parse_prores(put_be16(put_be32(tpl(s), 0, 48), 8, 40), 48), 5, 1, 0);
fn t06(s:ints) -> ints = rec(parse_prores(tpl(s), 0), 6, 0, 1);
fn t07(s:ints) -> ints = rec(parse_prores(tpl(s), 27), 7, 0, 1);
fn t08(s:ints) -> ints = rec(parse_prores(w(w(w(w(tpl(s), 0, 128), 1, 0), 2, 0), 3, 28), 64), 8, 0, 2);
fn t09(s:ints) -> ints = rec(parse_prores(put_be32(tpl(s), 0, 27), 64), 9, 0, 2);
fn t10(s:ints) -> ints = rec(parse_prores(put_be32(tpl(s), 0, 32), 28), 10, 0, 2);
fn t11(s:ints) -> ints = rec(parse_prores(w(tpl(s), 4, 88), 28), 11, 0, 3);
fn t12(s:ints) -> ints = rec(parse_prores(w(tpl(s), 7, 88), 28), 12, 0, 3);
fn t13(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 8, 19), 28), 13, 0, 4);
fn t14(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 8, 21), 28), 14, 0, 4);
fn t15(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 10, 2), 28), 15, 0, 5);

// --- Group B: 14 vectors (version, encoder_id, dimensions) ---
fn t16(s:ints) -> ints = rec(parse_prores(put_enc(tpl(s), 97, 112, 112, 108), 28), 16, 1, 0);
fn t17(s:ints) -> ints = rec(parse_prores(put_enc(tpl(s), 32, 32, 32, 32), 28), 17, 1, 0);
fn t18(s:ints) -> ints = rec(parse_prores(put_enc(tpl(s), 126, 126, 126, 126), 28), 18, 1, 0);
fn t19(s:ints) -> ints = rec(parse_prores(put_be16(put_be16(tpl(s), 16, 1), 18, 1), 28), 19, 1, 0);
fn t20(s:ints) -> ints = rec(parse_prores(put_be16(put_be16(tpl(s), 16, 16384), 18, 16384), 28), 20, 1, 0);
fn t21(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 10, 65535), 28), 21, 0, 5);
fn t22(s:ints) -> ints = rec(parse_prores(w(tpl(s), 12, 0), 28), 22, 0, 6);
fn t23(s:ints) -> ints = rec(parse_prores(w(tpl(s), 13, 31), 28), 23, 0, 6);
fn t24(s:ints) -> ints = rec(parse_prores(w(tpl(s), 14, 127), 28), 24, 0, 6);
fn t25(s:ints) -> ints = rec(parse_prores(w(tpl(s), 15, 128), 28), 25, 0, 6);
fn t26(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 16, 0), 28), 26, 0, 7);
fn t27(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 16, 16385), 28), 27, 0, 7);
fn t28(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 18, 0), 28), 28, 0, 7);
fn t29(s:ints) -> ints = rec(parse_prores(put_be16(tpl(s), 18, 16385), 28), 29, 0, 7);

// --- Group C: 14 vectors (chroma_format, interlace_mode, color & alpha metadata) ---
fn t30(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 128), 28), 30, 1, 0);
fn t31(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 192), 28), 31, 1, 0);
fn t32(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 132), 28), 32, 1, 0);
fn t33(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 200), 28), 33, 1, 0);
fn t34(s:ints) -> ints = rec(parse_prores(put_meta(tpl(s), 128, 17, 1, 1, 1, 0), 28), 34, 1, 0);
fn t35(s:ints) -> ints = rec(parse_prores(put_meta(tpl(s), 192, 17, 9, 16, 9, 0), 28), 35, 1, 0);
fn t36(s:ints) -> ints = rec(parse_prores(w(tpl(s), 25, 0), 28), 36, 1, 0);
fn t37(s:ints) -> ints = rec(parse_prores(w(tpl(s), 25, 1), 28), 37, 1, 0);
fn t38(s:ints) -> ints = rec(parse_prores(w(tpl(s), 25, 2), 28), 38, 1, 0);
fn t39(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 0), 28), 39, 0, 8);
fn t40(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 64), 28), 40, 0, 8);
fn t41(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 140), 28), 41, 0, 9);
fn t42(s:ints) -> ints = rec(parse_prores(w(tpl(s), 20, 204), 28), 42, 0, 9);
fn t43(s:ints) -> ints = rec(parse_prores(put_be32(tpl(s), 0, 64), 64), 43, 1, 0);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1229148230);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
