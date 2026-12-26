// opus_ogg_flac_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict parser & security verifier:
//   - Ogg page framing: "OggS", ver=0, flags (0..7), split-16 non-reflected CRC-32 (0x04C11DB7),
//     page_segments lacing table sum exact match, reject truncation/trailing garbage.
//   - OpusHead (RFC 7845): "OpusHead", ver=1, channels (1..255), pre_skip, output_gain,
//     mapping_family (0..2) with stream/coupled/channel-map bounds.
//   - FLAC "fLaC" / STREAMINFO: len=34, min_block >= 16, min_block <= max_block,
//     sample_rate != 0, channels (1..8), bits_per_sample (4..32).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn bxor(a:int, b:int) -> int = (a + b) - 2 * (a & b);
fn set_err(s:ints, code:int) -> ints = w(s, 69, code);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 256, s);

fn u16be(s:ints, p:int) -> int = r(s, p) * 256 + r(s, p + 1);
fn u16le(s:ints, p:int) -> int = r(s, p) + r(s, p + 1) * 256;
fn u24be(s:ints, p:int) -> int = r(s, p) * 65536 + r(s, p + 1) * 256 + r(s, p + 2);
fn is_4cc(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c && r(s, p + 3) == d) ? 1 : 0;

// ---------- Split-16 non-reflected CRC-32 (0x04C11DB7 => hi=1217, lo=7607) ----------
// Ogg CRC-32: init=0, xorout=0, stored LE at bytes 22..25 (treated as 0 during calculation).
// Registers: s[64]=hi, s[65]=lo, s[78]=start
fn __l_ocb2(s:ints, msb:int, nhi:int, nlo:int) -> ints =
  w(w(s, 64, msb == 1 ? bxor(nhi, 1217) : nhi), 65, msb == 1 ? bxor(nlo, 7607) : nlo);
fn __l_ocb1(s:ints, hi:int, lo:int) -> ints =
  __l_ocb2(s, (hi / 32768) & 1, ((hi & 32767) * 2) + ((lo / 32768) & 1), (lo & 32767) * 2);
fn ocb(s:ints) -> ints = __l_ocb1(s, r(s, 64), r(s, 65));
fn ocb8(s:ints) -> ints = ocb(ocb(ocb(ocb(ocb(ocb(ocb(ocb(s))))))));
fn ogg_crc_byte(s:ints, i:int) -> ints =
  ocb8(w(s, 64, bxor(r(s, 64), ((i >= 22 && i <= 25) ? 0 : r(s, 100 + i)) * 256)));
fn ogg_crc_calc(s:ints, blen:int) -> ints =
  iterate(ogg_crc_byte, blen, w(w(s, 64, 0), 65, 0));

fn __l_ogg_wc2(s:ints, hi:int, lo:int) -> ints =
  w(w(w(w(s, 122, lo % 256), 123, lo / 256), 124, hi % 256), 125, hi / 256);
fn __l_ogg_wc(s:ints) -> ints =
  __l_ogg_wc2(s, r(s, 64), r(s, 65));
fn ogg_write_crc(s:ints, blen:int) -> ints =
  __l_ogg_wc(ogg_crc_calc(s, blen));

fn __l_ogg_crc_flag(s:ints) -> ints =
  w(s, 77, (u16le(s, 122) == r(s, 65) && u16le(s, 124) == r(s, 64)) ? 1 : 0);

// ---------- Ogg page validator ----------
fn lace_sum_step(s:ints, i:int) -> ints =
  w(s, 70, r(s, 70) + r(s, 127 + i));

fn __l_ogg_crc_chk(s:ints) -> ints =
  r(s, 77) == 0 ? set_err(s, 6) : set_err(s, 0);

fn __l_ogg_laced(s:ints, blen:int, nseg:int) -> ints =
  (27 + nseg + r(s, 70)) != blen ? set_err(s, 5) :
  __l_ogg_crc_chk(__l_ogg_crc_flag(ogg_crc_calc(s, blen)));

fn __l_ogg_body(s:ints, blen:int, nseg:int) -> ints =
  (27 + nseg) > blen ? set_err(s, 4) :
  __l_ogg_laced(iterate(lace_sum_step, nseg, w(s, 70, 0)), blen, nseg);

fn validate_ogg(s:ints, blen:int) -> ints =
  blen < 27 ? set_err(s, 1) :
  is_4cc(s, 100, 79, 103, 103, 83) == 0 ? set_err(s, 2) :
  r(s, 104) != 0 ? set_err(s, 3) :
  r(s, 105) > 7 ? set_err(s, 7) :
  __l_ogg_body(s, blen, r(s, 126));

// ---------- OpusHead (RFC 7845) validator ----------
fn opus_magic_ok(s:ints) -> int =
  (is_4cc(s, 100, 79, 112, 117, 115) == 1 && is_4cc(s, 104, 72, 101, 97, 100) == 1) ? 1 : 0;

fn map_step(s:ints, i:int) -> ints =
  (r(s, 121 + i) < r(s, 71) || r(s, 121 + i) == 255) ? s : set_err(s, 17);

fn __l_opus_fam12(s:ints, blen:int, ch:int, st:int, cp:int) -> ints =
  blen != (21 + ch) ? set_err(s, 15) :
  st < 1 ? set_err(s, 16) :
  cp > st ? set_err(s, 16) :
  (st + cp) > 255 ? set_err(s, 16) :
  iterate(map_step, ch, w(w(s, 69, 0), 71, st + cp));

fn __l_opus_fam(s:ints, blen:int, ch:int, fam:int) -> ints =
  fam == 0 ? ((blen == 19 && ch <= 2) ? set_err(s, 0) : set_err(s, 14)) :
  (fam == 1 || fam == 2) ?
    (blen < 21 ? set_err(s, 15) : __l_opus_fam12(s, blen, ch, r(s, 119), r(s, 120))) :
  set_err(s, 13);

fn validate_opus(s:ints, blen:int) -> ints =
  blen < 19 ? set_err(s, 10) :
  opus_magic_ok(s) == 0 ? set_err(s, 11) :
  r(s, 108) != 1 ? set_err(s, 12) :
  r(s, 109) < 1 ? set_err(s, 12) :
  __l_opus_fam(s, blen, r(s, 109), r(s, 118));

// ---------- FLAC "fLaC" / STREAMINFO validator ----------
fn __l_flac_fields(s:ints, minb:int, maxb:int, srate:int, ch:int, bps:int) -> ints =
  minb < 16 ? set_err(s, 24) :
  maxb < minb ? set_err(s, 25) :
  srate == 0 ? set_err(s, 26) :
  (ch < 1 || ch > 8) ? set_err(s, 27) :
  (bps < 4 || bps > 32) ? set_err(s, 28) : set_err(s, 0);

fn validate_flac(s:ints, blen:int) -> ints =
  blen < 42 ? set_err(s, 20) :
  is_4cc(s, 100, 102, 76, 97, 67) == 0 ? set_err(s, 21) :
  (r(s, 104) & 127) != 0 ? set_err(s, 22) :
  u24be(s, 105) != 34 ? set_err(s, 23) :
  __l_flac_fields(
    s,
    u16be(s, 108),
    u16be(s, 110),
    r(s, 118) * 4096 + r(s, 119) * 16 + (r(s, 120) / 16),
    ((r(s, 120) / 2) & 7) + 1,
    ((r(s, 120) & 1) * 16) + (r(s, 121) / 16) + 1);

// ---------- Test fixture helpers ----------
fn put_ogg_hdr(s:ints, ver:int, flags:int, nseg:int) -> ints =
  w(w(w(w(w(w(w(clr_buf(s), 100, 79), 101, 103), 102, 103), 103, 83),
    104, ver), 105, flags), 126, nseg);

fn put_opus_hdr(s:ints, ver:int, ch:int, fam:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(clr_buf(s),
    100, 79), 101, 112), 102, 117), 103, 115),
    104, 72), 105, 101), 106, 97), 107, 100),
    108, ver), 109, ch), 110, 56), 118, fam);

fn put_flac_si(s:ints, b4:int, mlen:int, minb:int, maxb:int, b18:int, b19:int, b20:int, b21:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_buf(s),
    100, 102), 101, 76), 102, 97), 103, 67),
    104, b4), 107, mlen),
    108, minb / 256), 109, minb % 256),
    110, maxb / 256), 111, maxb % 256),
    118, b18), 119, b19), 120, b20), 121, b21);

fn flip_byte(s:ints, p:int) -> ints = w(s, p, bxor(r(s, p), 1));
fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Ogg tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(put_ogg_hdr(s, 0, 2, 0), 27), 27), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(w(put_ogg_hdr(s, 0, 2, 1), 127, 4), 128, 65), 32), 32), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(w(put_ogg_hdr(s, 0, 5, 2), 127, 2), 128, 3), 34), 34), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(w(put_ogg_hdr(s, 0, 0, 2), 127, 10), 128, 5), 44), 44), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(put_ogg_hdr(s, 0, 7, 0), 27), 27), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(put_ogg_hdr(s, 0, 0, 0), 27), 27), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(w(w(put_ogg_hdr(s, 0, 2, 1), 127, 2), 128, 171), 129, 205), 30), 30), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(put_ogg_hdr(s, 0, 2, 0), 103, 88), 27), 27), 7, 0);
fn __l_t8(s:ints) -> ints = rec(validate_ogg(put_ogg_hdr(s, 0, 2, 0), 26), 8, 0);
fn __l_t9(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(put_ogg_hdr(s, 1, 2, 0), 27), 27), 9, 0);
fn __l_t10(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(put_ogg_hdr(s, 0, 8, 0), 27), 27), 10, 0);
fn __l_t11(s:ints) -> ints = rec(validate_ogg(flip_byte(ogg_write_crc(put_ogg_hdr(s, 0, 2, 0), 27), 122), 27), 11, 0);
fn __l_t12(s:ints) -> ints = rec(validate_ogg(put_ogg_hdr(s, 0, 2, 4), 29), 12, 0);
fn __l_t13(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(put_ogg_hdr(s, 0, 2, 1), 127, 10), 32), 32), 13, 0);
fn __l_t14(s:ints) -> ints = rec(validate_ogg(ogg_write_crc(w(put_ogg_hdr(s, 0, 2, 1), 127, 2), 30), 31), 14, 0);
fn __l_t15(s:ints) -> ints = rec(validate_ogg(flip_byte(ogg_write_crc(w(w(put_ogg_hdr(s, 0, 2, 1), 127, 4), 128, 1), 32), 128), 32), 15, 0);

// OpusHead tests (16..29)
fn __l_t16(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 1, 0), 19), 16, 1);
fn __l_t17(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 2, 0), 19), 17, 1);
fn __l_t18(s:ints) -> ints =
  rec(validate_opus(w(w(w(w(w(w(w(w(put_opus_hdr(s, 1, 6, 1), 119, 4), 120, 2), 121, 0), 122, 1), 123, 2), 124, 3), 125, 4), 126, 5), 27), 18, 1);
fn __l_t19(s:ints) -> ints =
  rec(validate_opus(w(w(w(w(put_opus_hdr(s, 1, 2, 1), 119, 1), 120, 0), 121, 0), 122, 255), 23), 19, 1);
fn __l_t20(s:ints) -> ints =
  rec(validate_opus(w(w(w(w(w(w(put_opus_hdr(s, 1, 4, 2), 119, 4), 120, 0), 121, 0), 122, 1), 123, 2), 124, 3), 25), 20, 1);
fn __l_t21(s:ints) -> ints = rec(validate_opus(w(put_opus_hdr(s, 1, 2, 0), 104, 84), 19), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 2, 0), 18), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 2, 2, 0), 19), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 0, 0), 19), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 3, 0), 19), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 2, 0), 20), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_opus(put_opus_hdr(s, 1, 2, 3), 19), 27, 0);
fn __l_t28(s:ints) -> ints =
  rec(validate_opus(w(w(put_opus_hdr(s, 1, 2, 1), 119, 1), 120, 2), 23), 28, 0);
fn __l_t29(s:ints) -> ints =
  rec(validate_opus(w(w(w(w(put_opus_hdr(s, 1, 2, 1), 119, 1), 120, 0), 121, 0), 122, 5), 23), 29, 0);

// FLAC tests (30..43) — 44100=0x0AC44 (b18=10,b19=196,b20=64|..), 48000=0x0BB80 (b18=11,b19=184,b20=0|..)
fn __l_t30(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 4096, 4096, 10, 196, 66, 240), 42), 30, 1);
fn __l_t31(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 16, 65535, 11, 184, 1, 112), 42), 31, 1);
fn __l_t32(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 4096, 4096, 23, 112, 15, 240), 42), 32, 1);
fn __l_t33(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 16, 16, 1, 244, 0, 48), 42), 33, 1);
fn __l_t34(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 128, 34, 4096, 4096, 10, 196, 66, 240), 42), 34, 1);
fn __l_t35(s:ints) -> ints = rec(validate_flac(w(put_flac_si(s, 0, 34, 4096, 4096, 10, 196, 66, 240), 103, 88), 42), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 4096, 4096, 10, 196, 66, 240), 41), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 1, 34, 4096, 4096, 10, 196, 66, 240), 42), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 33, 4096, 4096, 10, 196, 66, 240), 42), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 15, 4096, 10, 196, 66, 240), 42), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 4096, 2048, 10, 196, 66, 240), 42), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 4096, 4096, 0, 0, 2, 240), 42), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 4096, 4096, 10, 196, 66, 32), 42), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_flac(put_flac_si(s, 0, 34, 0, 4096, 10, 196, 66, 240), 42), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
