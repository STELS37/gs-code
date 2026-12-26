// png_gif_webp_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc header/chunk security verifier:
//   - PNG (ISO/IEC 15948): sig, IHDR(13), IEEE CRC-32, bit_depth/color_type,
//     1..16384 bounds, pixel-bomb cap (67108864), unknown critical chunk reject, IEND(0).
//   - GIF87a/89a: sig, LSD bounds, pixel-bomb cap, GCT bounds, block/trailer 0x3B.
//   - WebP/RIFF: RIFF/size/WEBP, VP8 /VP8L/VP8X chunk bounds, even pad, dims cap.
// Strict linear s:ints (no recursion, no nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn bxor(a:int, b:int) -> int = (a + b) - 2 * (a & b);
fn set_err(s:ints, code:int) -> ints = w(s, 69, code);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 256, s);

fn u16be(s:ints, p:int) -> int = r(s, p) * 256 + r(s, p + 1);
fn u16le(s:ints, p:int) -> int = r(s, p) + r(s, p + 1) * 256;
fn u24le(s:ints, p:int) -> int = r(s, p) + r(s, p + 1) * 256 + r(s, p + 2) * 65536;
fn u32be_safe(s:ints, p:int) -> int =
  r(s, p) > 127 ? -1 :
  (r(s, p) * 16777216 + r(s, p + 1) * 65536 + r(s, p + 2) * 256 + r(s, p + 3));
fn u32le_safe(s:ints, p:int) -> int =
  r(s, p + 3) > 127 ? -1 :
  (r(s, p) + r(s, p + 1) * 256 + r(s, p + 2) * 65536 + r(s, p + 3) * 16777216);

fn wu32be_3(s:ints, p:int, v:int) -> ints = w(s, p + 3, v % 256);
fn wu32be_2(s:ints, p:int, v:int) -> ints = wu32be_3(w(s, p + 2, (v / 256) % 256), p, v);
fn wu32be_1(s:ints, p:int, v:int) -> ints = wu32be_2(w(s, p + 1, (v / 65536) % 256), p, v);
fn wu32be(s:ints, p:int, v:int) -> ints = wu32be_1(w(s, p, (v / 16777216) % 256), p, v);

fn wu32le_3(s:ints, p:int, v:int) -> ints = w(s, p + 3, (v / 16777216) % 256);
fn wu32le_2(s:ints, p:int, v:int) -> ints = wu32le_3(w(s, p + 2, (v / 65536) % 256), p, v);
fn wu32le_1(s:ints, p:int, v:int) -> ints = wu32le_2(w(s, p + 1, (v / 256) % 256), p, v);
fn wu32le(s:ints, p:int, v:int) -> ints = wu32le_1(w(s, p, v % 256), p, v);
fn wu16le(s:ints, p:int, v:int) -> ints = w(w(s, p, v % 256), p + 1, (v / 256) % 256);

// Split 16-bit IEEE CRC-32 (0xEDB88320 => hi=60856, lo=33568) in s[64]=hi, s[65]=lo.
// Unrolled 8 bit steps to avoid nested iterate.
fn __l_cb2(s:ints, lsb:int, nhi:int, nlo:int) -> ints =
  w(w(s, 64, lsb == 1 ? bxor(nhi, 60856) : nhi), 65, lsb == 1 ? bxor(nlo, 33568) : nlo);
fn __l_cb1(s:ints, hi:int, lo:int) -> ints =
  __l_cb2(s, lo & 1, hi / 2, (lo / 2) + ((hi & 1) * 32768));
fn cb(s:ints) -> ints = __l_cb1(s, r(s, 64), r(s, 65));
fn cb8(s:ints) -> ints = cb(cb(cb(cb(cb(cb(cb(cb(s))))))));
fn crc_byte_step(s:ints, idx:int) -> ints =
  cb8(w(s, 65, bxor(r(s, 65), r(s, r(s, 78) + idx))));
fn crc32_range(s:ints, start:int, count:int) -> ints =
  iterate(crc_byte_step, count, w(w(w(s, 64, 65535), 65, 65535), 78, start));

fn __l_wc2(s:ints, outp:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, outp, hi / 256), outp + 1, hi % 256), outp + 2, lo / 256), outp + 3, lo % 256);
fn __l_wc1(s:ints, outp:int) -> ints =
  __l_wc2(s, outp, bxor(r(s, 64), 65535), bxor(r(s, 65), 65535));
fn png_write_crc(s:ints, type_pos:int, data_len:int) -> ints =
  __l_wc1(crc32_range(s, type_pos, 4 + data_len), type_pos + 4 + data_len);

fn __l_set_crc_flag(s:ints, cp:int) -> ints =
  w(s, 77, (bxor(r(s, 64), 65535) == u16be(s, cp) && bxor(r(s, 65), 65535) == u16be(s, cp + 2)) ? 1 : 0);

// Pixel-bomb guard: 1..16384 each axis, w*h <= 67108864 (avoid i32 overflow).
fn dims_ok(wval:int, hval:int) -> int =
  wval < 1 ? 0 :
  hval < 1 ? 0 :
  wval > 16384 ? 0 :
  hval > 16384 ? 0 :
  wval > (67108864 / hval) ? 0 : 1;

fn png_fmt_ok(ct:int, bd:int) -> int =
  ct == 0 ? ((bd == 1 || bd == 2 || bd == 4 || bd == 8 || bd == 16) ? 1 : 0) :
  ct == 2 ? ((bd == 8 || bd == 16) ? 1 : 0) :
  ct == 3 ? ((bd == 1 || bd == 2 || bd == 4 || bd == 8) ? 1 : 0) :
  ct == 4 ? ((bd == 8 || bd == 16) ? 1 : 0) :
  ct == 6 ? ((bd == 8 || bd == 16) ? 1 : 0) : 0;

fn is_4cc(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c && r(s, p + 3) == d) ? 1 : 0;

fn png_sig_ok(s:ints) -> int =
  (r(s, 100) == 137 && r(s, 101) == 80 && r(s, 102) == 78 && r(s, 103) == 71 &&
   r(s, 104) == 13 && r(s, 105) == 10 && r(s, 106) == 26 && r(s, 107) == 10) ? 1 : 0;

// PNG chunk validator (single-chunk-per-call flat dispatch, no nested iterate)
// s[67]=pos, s[68]=end, s[69]=err, s[70]=seen_ihdr, s[71]=seen_iend, s[77]=crc_ok
fn __l_png_ihdr(s:ints, p:int, clen:int) -> ints =
  clen != 13 ? set_err(s, 12) :
  dims_ok(u32be_safe(s, p + 8), u32be_safe(s, p + 12)) == 0 ? set_err(s, 13) :
  png_fmt_ok(r(s, p + 17), r(s, p + 16)) == 0 ? set_err(s, 14) :
  (r(s, p + 18) != 0 || r(s, p + 19) != 0 || r(s, p + 20) > 1) ? set_err(s, 15) :
  w(w(s, 70, 1), 67, p + 25);

fn __l_png_crit(s:ints, p:int, clen:int) -> ints =
  is_4cc(s, p + 4, 73, 72, 68, 82) == 1 ?
    (r(s, 70) == 1 ? set_err(s, 11) : __l_png_ihdr(s, p, clen)) :
  r(s, 70) == 0 ? set_err(s, 10) :
  is_4cc(s, p + 4, 73, 69, 78, 68) == 1 ?
    (clen != 0 ? set_err(s, 16) : w(w(s, 71, 1), 67, p + 12)) :
  (is_4cc(s, p + 4, 80, 76, 84, 69) == 1 || is_4cc(s, p + 4, 73, 68, 65, 84) == 1) ?
    w(s, 67, p + 12 + clen) :
  set_err(s, 17);

fn __l_png_after_crc(s:ints, p:int, clen:int) -> ints =
  r(s, 77) == 0 ? set_err(s, 6) :
  ((r(s, p + 4) & 32) == 0) ? __l_png_crit(s, p, clen) :
  (r(s, 70) == 0 ? set_err(s, 10) : w(s, 67, p + 12 + clen));

fn __l_png_chk_body(s:ints, p:int, clen:int, endp:int) -> ints =
  clen < 0 ? set_err(s, 4) :
  (p + 12 + clen) > endp ? set_err(s, 5) :
  __l_png_after_crc(__l_set_crc_flag(crc32_range(s, p + 4, 4 + clen), p + 8 + clen), p, clen);

fn png_one_chunk(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 71) == 1 ? (r(s, 67) < r(s, 68) ? set_err(s, 18) : s) :
  r(s, 67) >= r(s, 68) ? set_err(s, 19) :
  (r(s, 67) + 12) > r(s, 68) ? set_err(s, 3) :
  __l_png_chk_body(s, r(s, 67), u32be_safe(s, r(s, 67)), r(s, 68));

fn __l_png_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 70) != 1 ? set_err(s, 10) :
  r(s, 71) != 1 ? set_err(s, 19) :
  r(s, 67) != r(s, 68) ? set_err(s, 18) : s;

fn png_chunks6(s:ints) -> ints =
  __l_png_fin(png_one_chunk(png_one_chunk(png_one_chunk(png_one_chunk(png_one_chunk(png_one_chunk(s)))))));

fn validate_png(s:ints, blen:int) -> ints =
  blen < 8 ? set_err(s, 1) :
  png_sig_ok(s) == 0 ? set_err(s, 2) :
  png_chunks6(w(w(w(w(w(s, 67, 108), 68, 100 + blen), 69, 0), 70, 0), 71, 0));

// GIF87a/89a validator
fn gif_sig_ok(s:ints) -> int =
  (r(s, 100) == 71 && r(s, 101) == 73 && r(s, 102) == 70 &&
   r(s, 103) == 56 && (r(s, 104) == 55 || r(s, 104) == 57) && r(s, 105) == 97) ? 1 : 0;

fn gct_len_v(n:int) -> int =
  3 * (n == 0 ? 2 : n == 1 ? 4 : n == 2 ? 8 : n == 3 ? 16 :
       n == 4 ? 32 : n == 5 ? 64 : n == 6 ? 128 : 256);

fn gct_len_at(s:ints) -> int =
  (r(s, 110) & 128) == 0 ? 0 : gct_len_v(r(s, 110) & 7);

fn __l_gif_blk(s:ints, p:int, endp:int) -> ints =
  r(s, p) == 59 ? ((p + 1) == endp ? w(s, 71, 1) : set_err(s, 28)) :
  r(s, p) == 44 ?
    ((p + 11) > endp ? set_err(s, 26) :
     (r(s, p + 10) != 0 ? set_err(s, 27) : w(s, 67, p + 11))) :
  set_err(s, 25);

fn gif_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 71) == 1 ? s :
  r(s, 67) >= r(s, 68) ? set_err(s, 24) :
  __l_gif_blk(s, r(s, 67), r(s, 68));

fn __l_gif_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s : (r(s, 71) == 1 ? s : set_err(s, 24));

fn __l_gif_body(s:ints, blen:int, gct:int) -> ints =
  (13 + gct) >= blen ? set_err(s, 23) :
  __l_gif_fin(iterate(gif_step, 8, w(w(w(w(s, 67, 113 + gct), 68, 100 + blen), 69, 0), 71, 0)));

fn validate_gif(s:ints, blen:int) -> ints =
  blen < 14 ? set_err(s, 20) :
  gif_sig_ok(s) == 0 ? set_err(s, 21) :
  dims_ok(u16le(s, 106), u16le(s, 108)) == 0 ? set_err(s, 22) :
  __l_gif_body(s, blen, gct_len_at(s));

// WebP/RIFF validator
fn __l_vp8_chk(s:ints, p:int, csz:int) -> ints =
  csz < 10 ? set_err(s, 37) :
  (r(s, p + 3) != 157 || r(s, p + 4) != 1 || r(s, p + 5) != 42) ? set_err(s, 38) :
  dims_ok(u16le(s, p + 6) & 16383, u16le(s, p + 8) & 16383) == 1 ? set_err(s, 0) : set_err(s, 39);

fn __l_vp8l_chk(s:ints, p:int, csz:int) -> ints =
  csz < 5 ? set_err(s, 40) :
  r(s, p) != 47 ? set_err(s, 41) :
  dims_ok(1 + (r(s, p + 1) + ((r(s, p + 2) & 63) * 256)),
          1 + ((r(s, p + 2) / 64) + r(s, p + 3) * 4 + ((r(s, p + 4) & 15) * 1024))) == 1 ? set_err(s, 0) : set_err(s, 42);

fn __l_vp8x_chk(s:ints, p:int, csz:int) -> ints =
  csz != 10 ? set_err(s, 43) :
  dims_ok(1 + u24le(s, p + 4), 1 + u24le(s, p + 7)) == 1 ? set_err(s, 0) : set_err(s, 44);

fn __l_webp_chunk(s:ints, blen:int, csz:int, pad:int) -> ints =
  csz < 0 ? set_err(s, 33) :
  (20 + csz + pad) != blen ? set_err(s, 34) :
  (pad == 1 && r(s, 120 + csz) != 0) ? set_err(s, 35) :
  is_4cc(s, 112, 86, 80, 56, 32) == 1 ? __l_vp8_chk(s, 120, csz) :
  is_4cc(s, 112, 86, 80, 56, 76) == 1 ? __l_vp8l_chk(s, 120, csz) :
  is_4cc(s, 112, 86, 80, 56, 88) == 1 ? __l_vp8x_chk(s, 120, csz) : set_err(s, 36);

fn validate_webp(s:ints, blen:int) -> ints =
  blen < 20 ? set_err(s, 30) :
  is_4cc(s, 100, 82, 73, 70, 70) == 0 ? set_err(s, 31) :
  is_4cc(s, 108, 87, 69, 66, 80) == 0 ? set_err(s, 32) :
  u32le_safe(s, 104) != (blen - 8) ? set_err(s, 33) :
  __l_webp_chunk(s, blen, u32le_safe(s, 116), u32le_safe(s, 116) & 1);

// Test fixture helpers
fn put_png_sig(s:ints) -> ints =
  w(w(w(w(w(w(w(w(clr_buf(s), 100, 137), 101, 80), 102, 78), 103, 71),
    104, 13), 105, 10), 106, 26), 107, 10);

fn put_ihdr(s:ints, p:int, ww:int, hh:int, bd:int, ct:int, comp:int, flt:int, intl:int) -> ints =
  png_write_crc(
    w(w(w(w(w(
      wu32be(wu32be(
        w(w(w(w(wu32be(s, p, 13), p + 4, 73), p + 5, 72), p + 6, 68), p + 7, 82),
        p + 8, ww), p + 12, hh),
      p + 16, bd), p + 17, ct), p + 18, comp), p + 19, flt), p + 20, intl),
    p + 4, 13);

fn put_empty_chunk(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  png_write_crc(w(w(w(w(wu32be(s, p, 0), p + 4, a), p + 5, b), p + 6, c), p + 7, d), p + 4, 0);

fn put_idat0(s:ints, p:int) -> ints = put_empty_chunk(s, p, 73, 68, 65, 84);
fn put_iend(s:ints, p:int) -> ints = put_empty_chunk(s, p, 73, 69, 78, 68);

fn build_png(s:ints, ww:int, hh:int, bd:int, ct:int, comp:int) -> ints =
  put_iend(put_idat0(put_ihdr(put_png_sig(s), 108, ww, hh, bd, ct, comp, 0, 0), 133), 145);

fn put_plte3(s:ints, p:int) -> ints =
  png_write_crc(
    w(w(w(w(wu32be(s, p, 3), p + 4, 80), p + 5, 76), p + 6, 84), p + 7, 69),
    p + 4, 3);

fn put_gif_hdr(s:ints, v:int, ww:int, hh:int, packed:int) -> ints =
  w(wu16le(wu16le(w(w(w(w(w(w(clr_buf(s), 100, 71), 101, 73), 102, 70),
    103, 56), 104, v), 105, 97), 106, ww), 108, hh), 110, packed);

fn put_webp_hdr(s:ints, fsz:int, a:int, b:int, c:int, d:int, csz:int) -> ints =
  wu32le(w(w(w(w(w(w(w(w(wu32le(w(w(w(w(clr_buf(s), 100, 82), 101, 73), 102, 70), 103, 70),
    104, fsz), 108, 87), 109, 69), 110, 66), 111, 80),
    112, a), 113, b), 114, c), 115, d), 116, csz);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

fn __l_t0(s:ints) -> ints = rec(validate_png(build_png(s, 1, 1, 8, 6, 0), 57), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_png(build_png(s, 16, 16, 8, 2, 0), 57), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_png(build_png(s, 8, 8, 1, 0, 0), 57), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_png(build_png(s, 4, 4, 16, 0, 0), 57), 3, 1);
fn __l_t4(s:ints) -> ints =
  rec(validate_png(put_iend(put_idat0(put_plte3(put_ihdr(put_png_sig(s), 108, 4, 4, 4, 3, 0, 0, 0), 133), 148), 160), 72), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_png(build_png(s, 8, 8, 8, 4, 0), 57), 5, 1);
fn __l_t6(s:ints) -> ints =
  rec(validate_png(put_iend(put_idat0(put_empty_chunk(put_ihdr(put_png_sig(s), 108, 2, 2, 8, 2, 0, 0, 0), 133, 116, 69, 88, 116), 145), 157), 69), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_png(build_png(s, 16384, 1, 8, 2, 0), 57), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_png(w(build_png(s, 1, 1, 8, 6, 0), 100, 136), 57), 8, 0);
fn __l_t9(s:ints) -> ints = rec(validate_png(put_png_sig(s), 7), 9, 0);
fn __l_t10(s:ints) -> ints = rec(validate_png(put_iend(put_png_sig(s), 108), 20), 10, 0);
fn __l_t11(s:ints) -> ints = rec(validate_png(w(build_png(s, 1, 1, 8, 6, 0), 111, 12), 57), 11, 0);
fn flip_byte(s:ints, p:int) -> ints = w(s, p, bxor(r(s, p), 1));
fn __l_t12(s:ints) -> ints = rec(validate_png(flip_byte(build_png(s, 1, 1, 8, 6, 0), 132), 57), 12, 0);
fn __l_t13(s:ints) -> ints = rec(validate_png(build_png(s, 4, 4, 4, 2, 0), 57), 13, 0);
fn __l_t14(s:ints) -> ints = rec(validate_png(build_png(s, 0, 1, 8, 6, 0), 57), 14, 0);
fn __l_t15(s:ints) -> ints = rec(validate_png(build_png(s, 16385, 1, 8, 6, 0), 57), 15, 0);
fn __l_t16(s:ints) -> ints = rec(validate_png(build_png(s, 16384, 16384, 8, 6, 0), 57), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_png(build_png(s, 2, 2, 8, 6, 1), 57), 17, 0);
fn __l_t18(s:ints) -> ints =
  rec(validate_png(put_iend(put_empty_chunk(put_ihdr(put_png_sig(s), 108, 2, 2, 8, 2, 0, 0, 0), 133, 88, 88, 88, 88), 145), 57), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_png(build_png(s, 1, 1, 8, 6, 0), 45), 19, 0);

fn __l_t20(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 55, 1, 1, 0), 113, 59), 14), 20, 1);
fn __l_t21(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 16, 16, 129), 125, 59), 26), 21, 1);
fn __l_t22(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 16384, 1, 0), 113, 59), 14), 22, 1);
fn __l_t23(s:ints) -> ints =
  rec(validate_gif(w(w(put_gif_hdr(s, 57, 4, 4, 0), 113, 44), 124, 59), 25), 23, 1);
fn __l_t24(s:ints) -> ints = rec(validate_gif(w(w(put_gif_hdr(s, 57, 1, 1, 0), 103, 57), 113, 59), 14), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_gif(put_gif_hdr(s, 57, 1, 1, 0), 12), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 0, 1, 0), 113, 59), 14), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 1, 16385, 0), 113, 59), 14), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 16384, 16384, 0), 113, 59), 14), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 4, 4, 129), 120, 59), 21), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 4, 4, 0), 113, 0), 14), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_gif(w(put_gif_hdr(s, 57, 4, 4, 0), 113, 44), 20), 31, 0);

fn build_vp8(s:ints, csz:int, b3:int, ww:int, hh:int) -> ints =
  wu16le(wu16le(w(w(w(put_webp_hdr(s, 12 + csz + (csz & 1), 86, 80, 56, 32, csz),
    123, b3), 124, 1), 125, 42), 126, ww), 128, hh);

fn build_vp8l(s:ints, sig:int) -> ints =
  w(w(w(w(w(put_webp_hdr(s, 18, 86, 80, 56, 76, 5),
    120, sig), 121, 31), 122, 0), 123, 7), 124, 0);

fn build_vp8x(s:ints, wm1:int, hm1:int) -> ints =
  w(w(w(w(w(w(put_webp_hdr(s, 22, 86, 80, 56, 88, 10),
    124, wm1 % 256), 125, (wm1 / 256) % 256), 126, (wm1 / 65536) % 256),
    127, hm1 % 256), 128, (hm1 / 256) % 256), 129, (hm1 / 65536) % 256);

fn __l_t32(s:ints) -> ints = rec(validate_webp(build_vp8(s, 10, 157, 16, 16), 30), 32, 1);
fn __l_t33(s:ints) -> ints = rec(validate_webp(build_vp8(s, 11, 157, 16, 16), 32), 33, 1);
fn __l_t34(s:ints) -> ints = rec(validate_webp(build_vp8l(s, 47), 26), 34, 1);
fn __l_t35(s:ints) -> ints = rec(validate_webp(build_vp8x(s, 99, 49), 30), 35, 1);
fn __l_t36(s:ints) -> ints = rec(validate_webp(w(build_vp8(s, 10, 157, 16, 16), 100, 88), 30), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_webp(w(build_vp8(s, 10, 157, 16, 16), 108, 88), 30), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_webp(wu32le(build_vp8(s, 10, 157, 16, 16), 104, 99), 30), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_webp(put_webp_hdr(s, 22, 70, 79, 79, 32, 10), 30), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_webp(build_vp8(s, 11, 157, 16, 16), 31), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_webp(build_vp8x(s, 16384, 49), 30), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_webp(build_vp8(s, 10, 0, 16, 16), 30), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_webp(build_vp8l(s, 46), 26), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
