// Pure-GS Zero-Libc Core: gs_raster_png_decode_pure
// Deterministic PNG signature/IHDR/CRC-32/Adler-32/chunk validator and header parser
// matching selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.c.
// Reuses std/crc32_ieee.gs, std/png.gs, and std/png-decode.gs.
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2047]    : PNG / raw byte buffer (0..255 each)
//   s[2048]       : magic 1380994609 ("RPD1")
//   s[2049]       : op (1=parse-png, 2=crc32, 3=valid-ihdr, 4=adler32, 5=channels-of, 6=paeth, 99=selftest)
//   s[2050]       : lenA (0..2048)
//   s[2051]       : flags (must be 0)
//   s[2052..2058] : scalar args (w, h, bd, ct, comp, flt, itl for op 3; ct, w for op 5; a, b, c for op 6)
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code (0=OK, -1..-8 matching gs_raster_png_decode.c parse_png)
//   s[3970]       : out_len
//   s[3971]       : aux0 (crc32 / adler32 / valid / channels / paeth / width / selftest_passed)
//   s[3972]       : aux1 (height / stride / selftest_total)
//   s[3973]       : aux2 (bit_depth)
//   s[3974]       : aux3 (color_type)
//   s[3975]       : aux4 (interlaced)
//   s[3976]       : aux5 (idat_len)
//   s[3977]       : aux6 (chunk_count)

import std/crc32_ieee
import std/png
import std/png-decode

fn rpd_magic() -> int = 1380994609;

fn rpd_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn rpd_u32(x:int) -> int = x & 4294967295;
fn rpd_i32(x:int) -> int =
  let u = x & 4294967295 in
  u >= 2147483648 ? (u - 4294967296) : u;

fn rpd_rd32be(s:ints, off:int) -> int =
  rpd_b(s, off) * 16777216 +
  rpd_b(s, off + 1) * 65536 +
  rpd_b(s, off + 2) * 256 +
  rpd_b(s, off + 3);

fn rpd_set_hdr(s:ints, ok:int, err:int, olen:int, a0:int, a1:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  ints_set(s3, 3972, a1);

fn rpd_fail(s:ints, err:int) -> ints =
  let s0 = rpd_set_hdr(s, 0, err, 0, 0, 0) in
  let s1 = ints_set(ints_set(ints_set(s0, 3973, 0), 3974, 0), 3975, 0) in
  ints_set(ints_set(s1, 3976, 0), 3977, 0);

// IEEE 802.3 CRC-32 bit-by-bit (uses std/crc32_ieee polynomial 0xEDB88320, unrolled 8x)
fn rpd_crc_bit(c:int) -> int =
  let u = rpd_u32(c) in
  (u & 1) != 0 ? rpd_u32((u >> 1) ^ crc32_ieee_poly()) : (u >> 1);

fn rpd_crc_byte(crc:int, byte:int) -> int =
  let c0 = rpd_u32(crc ^ byte) in
  let c1 = rpd_crc_bit(rpd_crc_bit(rpd_crc_bit(rpd_crc_bit(c0)))) in
  rpd_crc_bit(rpd_crc_bit(rpd_crc_bit(rpd_crc_bit(c1))));

fn rpd_crc_byte_step(crc:int, i:int, s:ints, base:int) -> int =
  rpd_crc_byte(crc, rpd_b(s, base + i));

fn rpd_crc32(s:ints, base:int, len:int) -> int =
  crc32_ieee_len_ok(len) == 0 ? 0 :
  let c = iterate(rpd_crc_byte_step, len, crc32_ieee_init(), s, base) in
  rpd_u32(c ^ crc32_ieee_xorout());

// RFC 1950 Adler-32 (scalar accumulator: acc = b * 65536 + a)
fn rpd_adler_step(acc:int, i:int, s:ints, base:int) -> int =
  let a0 = acc & 65535 in
  let b0 = (acc >> 16) & 65535 in
  let a = (a0 + rpd_b(s, base + i)) % 65521 in
  let b = (b0 + a) % 65521 in
  b * 65536 + a;

fn rpd_adler32(s:ints, base:int, len:int) -> int =
  rpd_u32(iterate(rpd_adler_step, len, 1, s, base));

fn rpd_valid_ihdr(w:int, h:int, bd:int, ct:int, comp:int, flt:int, itl:int) -> int =
  (w <= 0 || h <= 0 || w > 1024 || h > 1024) ? 0 :
  (comp != 0 || flt != 0 || itl < 0 || itl > 1) ? 0 :
  ct == 0 ? ((bd == 1 || bd == 2 || bd == 4 || bd == 8 || bd == 16) ? 1 : 0) :
  ct == 2 ? ((bd == 8 || bd == 16) ? 1 : 0) :
  ct == 3 ? ((bd == 1 || bd == 2 || bd == 4 || bd == 8) ? 1 : 0) :
  ct == 4 ? ((bd == 8 || bd == 16) ? 1 : 0) :
  ct == 6 ? ((bd == 8 || bd == 16) ? 1 : 0) : 0;

fn rpd_channels_of(ct:int) -> int =
  (ct == 0 || ct == 3) ? 1 :
  ct == 2 ? 3 :
  ct == 4 ? 2 :
  ct == 6 ? 4 : 0;

fn rpd_abs(x:int) -> int = x < 0 ? (0 - x) : x;

fn rpd_paeth(a:int, b:int, c:int) -> int =
  let p = a + b - c in
  let pa = rpd_abs(p - a) in
  let pb = rpd_abs(p - b) in
  let pc = rpd_abs(p - c) in
  (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);

fn rpd_sig_ok(s:ints, la:int) -> int =
  (la >= std_png_sig_bytes() &&
   rpd_b(s, 0) == 137 && rpd_b(s, 1) == 80 && rpd_b(s, 2) == 78 && rpd_b(s, 3) == 71 &&
   rpd_b(s, 4) == 13 && rpd_b(s, 5) == 10 && rpd_b(s, 6) == 26 && rpd_b(s, 7) == 10) ? 1 : 0;

fn rpd_type_is(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (rpd_b(s, off) == a && rpd_b(s, off + 1) == b && rpd_b(s, off + 2) == c && rpd_b(s, off + 3) == d) ? 1 : 0;

// Chunk loop state in s[3980..3994]:
//   3980: pos, 3981: err, 3982: seen_ihdr, 3983: seen_plte, 3984: seen_idat,
//   3985: idat_ended, 3986: seen_iend, 3987: width, 3988: height, 3989: bit_depth,
//   3990: color_type, 3991: interlaced, 3992: idat_len, 3993: chunk_count, 3994: plte_len
fn rpd_handle_ihdr(s:ints, pos:int, clen:int) -> ints =
  (ints_get(s, 3982, 0) != 0 || clen != std_png_ihdr_bytes()) ? ints_set(s, 3981, -4) :
  let d = pos + 8 in
  let w = rpd_rd32be(s, d) in
  let h = rpd_rd32be(s, d + 4) in
  let bd = rpd_b(s, d + 8) in
  let ct = rpd_b(s, d + 9) in
  let itl = rpd_b(s, d + 12) in
  rpd_valid_ihdr(w, h, bd, ct, rpd_b(s, d + 10), rpd_b(s, d + 11), itl) == 0 ? ints_set(s, 3981, -4) :
  let s1 = ints_set(ints_set(ints_set(s, 3987, w), 3988, h), 3989, bd) in
  let s2 = ints_set(ints_set(s1, 3990, ct), 3991, itl) in
  ints_set(ints_set(s2, 3982, 1), 3980, pos + 12 + clen);

fn rpd_handle_plte(s:ints, pos:int, clen:int) -> ints =
  let ct = ints_get(s, 3990, 0) in
  (ints_get(s, 3982, 0) == 0 || ints_get(s, 3983, 0) != 0 || ints_get(s, 3984, 0) != 0 ||
   clen == 0 || (clen % 3) != 0 || clen > 768 || ct == 0 || ct == 4)
    ? ints_set(s, 3981, -5)
    : ints_set(ints_set(ints_set(s, 3983, 1), 3994, clen / 3), 3980, pos + 12 + clen);

fn rpd_handle_idat(s:ints, pos:int, clen:int) -> ints =
  (ints_get(s, 3982, 0) == 0 || ints_get(s, 3985, 0) != 0)
    ? ints_set(s, 3981, -7)
    : ints_set(ints_set(ints_set(s, 3984, 1), 3992, ints_get(s, 3992, 0) + clen), 3980, pos + 12 + clen);

fn rpd_handle_iend(s:ints, pos:int, clen:int) -> ints =
  (ints_get(s, 3982, 0) == 0 || ints_get(s, 3984, 0) == 0 || clen != 0)
    ? ints_set(s, 3981, -8)
    : ints_set(ints_set(s, 3986, 1), 3980, pos + 12 + clen);

fn rpd_chunk_dispatch(s:ints, pos:int, clen:int) -> ints =
  let nc = ints_get(s, 3993, 0) + 1 in
  let tp = pos + 4 in
  rpd_type_is(s, tp, 73, 72, 68, 82) == 1 ? rpd_handle_ihdr(ints_set(s, 3993, nc), pos, clen) :
  rpd_type_is(s, tp, 80, 76, 84, 69) == 1 ? rpd_handle_plte(ints_set(s, 3993, nc), pos, clen) :
  rpd_type_is(s, tp, 73, 68, 65, 84) == 1 ? rpd_handle_idat(ints_set(s, 3993, nc), pos, clen) :
  rpd_type_is(s, tp, 73, 69, 78, 68) == 1 ? rpd_handle_iend(ints_set(s, 3993, nc), pos, clen) :
  let s1 = ints_get(s, 3984, 0) != 0 ? ints_set(s, 3985, 1) : s in
  ints_set(ints_set(s1, 3993, nc), 3980, pos + 12 + clen);

// Flat single-loop chunk+CRC state machine (no nested iterate):
//   3995: mode (0=chunk hdr, 1=crc bytes)
//   3996: crc_pos, 3997: crc_end, 3998: crc_acc, 3999: cur_clen
fn rpd_chunk_start(s:ints, pos:int, la:int) -> ints =
  pos >= la ? s :
  pos + 12 > la ? ints_set(s, 3981, -2) :
  let clen = rpd_rd32be(s, pos) in
  (clen < 0 || pos + 12 + clen > la) ? ints_set(s, 3981, -2) :
  let s0 = ints_set(ints_set(s, 3995, 1), 3996, pos + 4) in
  let s1 = ints_set(ints_set(s0, 3997, pos + 8 + clen), 3998, rpd_i32(crc32_ieee_init())) in
  ints_set(s1, 3999, clen);

fn rpd_chunk_crc_tick(s:ints) -> ints =
  let cp = ints_get(s, 3996, 0) in
  let ce = ints_get(s, 3997, 0) in
  let acc = rpd_u32(ints_get(s, 3998, 0)) in
  cp < ce ? ints_set(ints_set(s, 3998, rpd_i32(rpd_crc_byte(acc, rpd_b(s, cp)))), 3996, cp + 1) :
  let pos = ints_get(s, 3980, 0) in
  let clen = ints_get(s, 3999, 0) in
  let want = rpd_rd32be(s, pos + 8 + clen) in
  let got = rpd_u32(acc ^ crc32_ieee_xorout()) in
  want != got ? ints_set(s, 3981, -3) :
  rpd_chunk_dispatch(ints_set(s, 3995, 0), pos, clen);

fn rpd_chunk_step(s:ints, i:int, la:int) -> ints =
  (ints_get(s, 3981, 0) != 0 || ints_get(s, 3986, 0) != 0) ? s :
  ints_get(s, 3995, 0) == 0 ? rpd_chunk_start(s, ints_get(s, 3980, 0), la) :
  rpd_chunk_crc_tick(s);

fn rpd_parse_png(s:ints, la:int) -> ints =
  rpd_sig_ok(s, la) == 0 ? rpd_fail(s, -1) :
  let z0 = ints_set(ints_set(ints_set(ints_set(s, 3980, 8), 3981, 0), 3982, 0), 3983, 0) in
  let z1 = ints_set(ints_set(ints_set(ints_set(z0, 3984, 0), 3985, 0), 3986, 0), 3992, 0) in
  let z2 = ints_set(ints_set(ints_set(z1, 3993, 0), 3994, 0), 3995, 0) in
  let r = iterate(rpd_chunk_step, 2112, z2, la) in
  let err = ints_get(r, 3981, 0) in
  err != 0 ? rpd_fail(r, err) :
  (ints_get(r, 3982, 0) == 0 || ints_get(r, 3984, 0) == 0 || ints_get(r, 3986, 0) == 0)
    ? rpd_fail(r, -8)
    : (
      let s0 = rpd_set_hdr(r, std_png_dec_status_ok(), 0, 0, ints_get(r, 3987, 0), ints_get(r, 3988, 0)) in
      let s1 = ints_set(ints_set(ints_set(s0, 3973, ints_get(r, 3989, 0)), 3974, ints_get(r, 3990, 0)), 3975, ints_get(r, 3991, 0)) in
      ints_set(ints_set(s1, 3976, ints_get(r, 3992, 0)), 3977, ints_get(r, 3993, 0))
    );

// Build valid 1x1 red RGBA PNG (67 bytes) in s[0..66] for selftest
fn rpd_put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn rpd_put_crc(s:ints, off:int, c:int) -> ints =
  let u = rpd_u32(c) in
  rpd_put4(s, off, (u >> 24) & 255, (u >> 16) & 255, (u >> 8) & 255, u & 255);

fn rpd_make_1x1_png(s:ints) -> ints =
  let s0 = rpd_put4(rpd_put4(s, 0, 137, 80, 78, 71), 4, 13, 10, 26, 10) in
  let s1 = rpd_put4(rpd_put4(s0, 8, 0, 0, 0, 13), 12, 73, 72, 68, 82) in
  let s2 = rpd_put4(rpd_put4(s1, 16, 0, 0, 0, 1), 20, 0, 0, 0, 1) in
  let s3 = ints_set(rpd_put4(s2, 24, 8, 6, 0, 0), 28, 0) in
  let s4 = rpd_put_crc(s3, 29, rpd_crc32(s3, 12, 17)) in
  let s5 = rpd_put4(rpd_put4(s4, 33, 0, 0, 0, 16), 37, 73, 68, 65, 84) in
  let s6 = rpd_put4(rpd_put4(s5, 41, 120, 1, 1, 5), 45, 0, 250, 255, 0) in
  let s7 = rpd_put4(s6, 49, 255, 0, 0, 255) in
  let ad = rpd_adler32(s7, 48, 5) in
  let s8 = rpd_put_crc(s7, 53, ad) in
  let s9 = rpd_put_crc(s8, 57, rpd_crc32(s8, 37, 20)) in
  let s10 = rpd_put4(rpd_put4(s9, 61, 0, 0, 0, 0), 65, 73, 69, 78, 68) in
  rpd_put_crc(s10, 69, rpd_crc32(s10, 65, 4));

fn rpd_selftest(s:ints) -> ints =
  // 1. CRC32 KAT "123456789" == 0xCBF43926
  let k0 = rpd_put4(rpd_put4(s, 0, 49, 50, 51, 52), 4, 53, 54, 55, 56) in
  let k1 = ints_set(k0, 8, 57) in
  let p1 = rpd_crc32(k1, 0, 9) == crc32_ieee_kat_1_9() ? 1 : 0 in
  // 2. Valid 1x1 RGBA PNG (73 bytes)
  let png = rpd_make_1x1_png(k1) in
  let r2 = rpd_parse_png(png, 73) in
  let p2 = (ints_get(r2, 3968, 0) == 1 && ints_get(r2, 3971, 0) == 1 &&
            ints_get(r2, 3972, 0) == 1 && ints_get(r2, 3973, 0) == 8 &&
            ints_get(r2, 3974, 0) == 6 && ints_get(r2, 3977, 0) == 3) ? 1 : 0 in
  // 3. Bad signature -> -1 (restore byte 0 afterward)
  let r3 = rpd_parse_png(ints_set(r2, 0, 0), 73) in
  let p3 = ints_get(r3, 3969, 0) == -1 ? 1 : 0 in
  let r3b = ints_set(r3, 0, 137) in
  // 4. Truncated chunk -> -2
  let r4 = rpd_parse_png(r3b, 40) in
  let p4 = ints_get(r4, 3969, 0) == -2 ? 1 : 0 in
  // 5. Corrupted CRC32 -> -3
  let r5 = rpd_parse_png(ints_set(r4, 20, 99), 73) in
  let p5 = ints_get(r5, 3969, 0) == -3 ? 1 : 0 in
  // 6. valid_ihdr checks
  let p6 = (rpd_valid_ihdr(16, 16, 8, 6, 0, 0, 0) == 1 && rpd_valid_ihdr(0, 1, 8, 6, 0, 0, 0) == 0 && rpd_valid_ihdr(1, 1, 4, 2, 0, 0, 0) == 0) ? 1 : 0 in
  // 7. paeth & channels_of
  let p7 = (rpd_paeth(10, 20, 15) == 15 && rpd_channels_of(6) == 4 && rpd_channels_of(2) == 3) ? 1 : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 in
  rpd_set_hdr(r5, passed == 7 ? 1 : 0, passed == 7 ? 0 : 1, 0, passed, 7);

fn rpd_dispatch(s:ints) -> ints =
  ints_len(s) < 4096 ? rpd_fail(s, 1) :
  ints_get(s, 2048, 0) != rpd_magic() ? rpd_fail(s, 1) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  ints_get(s, 2051, 0) != 0 ? rpd_fail(s, 1) :
  (la < 0 || la > 2048) ? rpd_fail(s, 2) :
  op == 1 ? rpd_parse_png(s, la) :
  op == 2 ? rpd_set_hdr(s, 1, 0, 0, rpd_i32(rpd_crc32(s, 0, la)), 0) :
  op == 3 ? rpd_set_hdr(s, 1, 0, 0, rpd_valid_ihdr(ints_get(s, 2052, 0), ints_get(s, 2053, 0), ints_get(s, 2054, 0), ints_get(s, 2055, 0), ints_get(s, 2056, 0), ints_get(s, 2057, 0), ints_get(s, 2058, 0)), 0) :
  op == 4 ? rpd_set_hdr(s, 1, 0, 0, rpd_i32(rpd_adler32(s, 0, la)), 0) :
  op == 5 ? rpd_set_hdr(s, 1, 0, 0, rpd_channels_of(ints_get(s, 2052, 0)), std_png_row_stride(ints_get(s, 2053, 0), rpd_channels_of(ints_get(s, 2052, 0)))) :
  op == 6 ? rpd_set_hdr(s, 1, 0, 0, rpd_paeth(ints_get(s, 2052, 0), ints_get(s, 2053, 0), ints_get(s, 2054, 0)), 0) :
  op == 99 ? rpd_selftest(s) :
  rpd_fail(s, 1);

fn main(s:ints) -> ints = rpd_dispatch(s);
