// GS-CODE-PURE-GS-W64-WAVE64-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Sony Wave64 (.w64) 16-byte GUID chunk framing, fmt & data guards.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..1023    : Wave64 input byte buffer (1 byte per int)
//   7000..7012 : parser state & parsed metadata
//   7936..7943 : summary <8i (pass, fail, total, overall_ok, 0, 0, 0, 0)
//   7944..7985 : per-check flags (42 checks: 1=PASS, 0=FAIL)

fn r_u8(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn r_le16(s:ints, off:int) -> int =
  (ints_get(s, off, 0) & 255) + ((ints_get(s, off + 1, 0) & 255) * 256);

fn r_le32_pos(s:ints, off:int) -> int =
  let b3 = ints_get(s, off + 3, 0) & 255 in
  (b3 >= 128) ? -1 :
  ((ints_get(s, off, 0) & 255)
   + ((ints_get(s, off + 1, 0) & 255) * 256)
   + ((ints_get(s, off + 2, 0) & 255) * 65536)
   + (b3 * 16777216));

fn u32_is_zero(s:ints, off:int) -> int =
  ((r_u8(s, off) == 0) && (r_u8(s, off + 1) == 0) &&
   (r_u8(s, off + 2) == 0) && (r_u8(s, off + 3) == 0)) ? 1 : 0;

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = ints_set(s, off, v & 255) in
  ints_set(s1, off + 1, (v / 256) & 255);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = ints_set(s, off, v & 255) in
  let s2 = ints_set(s1, off + 1, (v / 256) & 255) in
  let s3 = ints_set(s2, off + 2, (v / 65536) & 255) in
  ints_set(s3, off + 3, (v / 16777216) & 255);

fn w_le64_lo(s:ints, off:int, v:int) -> ints =
  let s1 = w_le32(s, off, v) in
  w_le32(s1, off + 4, 0);

fn set_err(s:ints, code:int) -> ints = ints_set(s, 7000, code);

// --- 16-byte GUID tables ---
// riff: 72 69 66 66 2E 91 CF 11 A5 D6 28 DB 04 C1 00 00
fn guid_riff_byte(i:int) -> int =
  (i == 0) ? 114 : (i == 1) ? 105 : (i == 2) ? 102 : (i == 3) ? 102 :
  (i == 4) ? 46 : (i == 5) ? 145 : (i == 6) ? 207 : (i == 7) ? 17 :
  (i == 8) ? 165 : (i == 9) ? 214 : (i == 10) ? 40 : (i == 11) ? 219 :
  (i == 12) ? 4 : (i == 13) ? 193 : 0;

// common suffix [4..15] for wave / fmt / data / junk:
// F3 AC D3 11 8C D1 00 C0 4F 8E DB 8A
fn guid_wave_suf(i:int) -> int =
  (i == 4) ? 243 : (i == 5) ? 172 : (i == 6) ? 211 : (i == 7) ? 17 :
  (i == 8) ? 140 : (i == 9) ? 209 : (i == 10) ? 0 : (i == 11) ? 192 :
  (i == 12) ? 79 : (i == 13) ? 142 : (i == 14) ? 219 : 138;

fn guid_wave_byte(i:int) -> int =
  (i == 0) ? 119 : (i == 1) ? 97 : (i == 2) ? 118 : (i == 3) ? 101 :
  guid_wave_suf(i);

fn guid_fmt_byte(i:int) -> int =
  (i == 0) ? 102 : (i == 1) ? 109 : (i == 2) ? 116 : (i == 3) ? 32 :
  guid_wave_suf(i);

fn guid_data_byte(i:int) -> int =
  (i == 0) ? 100 : (i == 1) ? 97 : (i == 2) ? 116 : (i == 3) ? 97 :
  guid_wave_suf(i);

fn guid_junk_byte(i:int) -> int =
  (i == 0) ? 106 : (i == 1) ? 117 : (i == 2) ? 110 : (i == 3) ? 107 :
  guid_wave_suf(i);

// Non-nested 16-byte GUID comparisons
fn eq_guid_riff(s:ints, off:int) -> int =
  ((r_u8(s, off) == guid_riff_byte(0)) && (r_u8(s, off + 1) == guid_riff_byte(1)) &&
   (r_u8(s, off + 2) == guid_riff_byte(2)) && (r_u8(s, off + 3) == guid_riff_byte(3)) &&
   (r_u8(s, off + 4) == guid_riff_byte(4)) && (r_u8(s, off + 5) == guid_riff_byte(5)) &&
   (r_u8(s, off + 6) == guid_riff_byte(6)) && (r_u8(s, off + 7) == guid_riff_byte(7)) &&
   (r_u8(s, off + 8) == guid_riff_byte(8)) && (r_u8(s, off + 9) == guid_riff_byte(9)) &&
   (r_u8(s, off + 10) == guid_riff_byte(10)) && (r_u8(s, off + 11) == guid_riff_byte(11)) &&
   (r_u8(s, off + 12) == guid_riff_byte(12)) && (r_u8(s, off + 13) == guid_riff_byte(13)) &&
   (r_u8(s, off + 14) == guid_riff_byte(14)) && (r_u8(s, off + 15) == guid_riff_byte(15))) ? 1 : 0;

fn eq_wave_suf(s:ints, off:int) -> int =
  ((r_u8(s, off + 4) == guid_wave_suf(4)) && (r_u8(s, off + 5) == guid_wave_suf(5)) &&
   (r_u8(s, off + 6) == guid_wave_suf(6)) && (r_u8(s, off + 7) == guid_wave_suf(7)) &&
   (r_u8(s, off + 8) == guid_wave_suf(8)) && (r_u8(s, off + 9) == guid_wave_suf(9)) &&
   (r_u8(s, off + 10) == guid_wave_suf(10)) && (r_u8(s, off + 11) == guid_wave_suf(11)) &&
   (r_u8(s, off + 12) == guid_wave_suf(12)) && (r_u8(s, off + 13) == guid_wave_suf(13)) &&
   (r_u8(s, off + 14) == guid_wave_suf(14)) && (r_u8(s, off + 15) == guid_wave_suf(15))) ? 1 : 0;

fn eq_guid_tag(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  ((r_u8(s, off) == b0) && (r_u8(s, off + 1) == b1) &&
   (r_u8(s, off + 2) == b2) && (r_u8(s, off + 3) == b3) &&
   (eq_wave_suf(s, off) == 1)) ? 1 : 0;

// --- Fixture writers ---

fn w_riff_step(s:ints, i:int, off:int) -> ints = ints_set(s, off + i, guid_riff_byte(i));
fn w_wave_step(s:ints, i:int, off:int) -> ints = ints_set(s, off + i, guid_wave_byte(i));
fn w_fmt_step(s:ints, i:int, off:int) -> ints = ints_set(s, off + i, guid_fmt_byte(i));
fn w_data_step(s:ints, i:int, off:int) -> ints = ints_set(s, off + i, guid_data_byte(i));
fn w_junk_step(s:ints, i:int, off:int) -> ints = ints_set(s, off + i, guid_junk_byte(i));

fn w_w64_hdr(s:ints, fsize:int) -> ints =
  let s1 = iterate(w_riff_step, 16, s, 0) in
  let s2 = w_le64_lo(s1, 16, fsize) in
  iterate(w_wave_step, 16, s2, 24);

fn w_fmt_chunk(s:ints, off:int, csize:int, afmt:int, ch:int, sr:int, ba:int, bps:int) -> ints =
  let s1 = iterate(w_fmt_step, 16, s, off) in
  let s2 = w_le64_lo(s1, off + 16, csize) in
  let s3 = w_le16(s2, off + 24, afmt) in
  let s4 = w_le16(s3, off + 26, ch) in
  let s5 = w_le32(s4, off + 28, sr) in
  let s6 = w_le32(s5, off + 32, sr * ba) in
  let s7 = w_le16(s6, off + 36, ba) in
  w_le16(s7, off + 38, bps);

fn w_data_chunk(s:ints, off:int, csize:int) -> ints =
  let s1 = iterate(w_data_step, 16, s, off) in
  w_le64_lo(s1, off + 16, csize);

fn w_junk_chunk(s:ints, off:int, csize:int) -> ints =
  let s1 = iterate(w_junk_step, 16, s, off) in
  w_le64_lo(s1, off + 16, csize);

// Standard valid file: 40B header + 40B fmt + 32B data (8B payload) = 112B
fn mk_valid_w64(s:ints) -> ints =
  let s1 = w_w64_hdr(s, 112) in
  let s2 = w_fmt_chunk(s1, 40, 40, 1, 2, 48000, 4, 16) in
  w_data_chunk(s2, 80, 32);

// --- Validators ---

fn is_valid_bps(v:int) -> int =
  ((v == 8) || (v == 16) || (v == 24) || (v == 32)) ? 1 : 0;

fn parse_fmt_fields(s:ints, off:int, csize:int) -> ints =
  let afmt = r_le16(s, off + 24) in
  let ch = r_le16(s, off + 26) in
  let sr = r_le32_pos(s, off + 28) in
  let ba = r_le16(s, off + 36) in
  let bps = r_le16(s, off + 38) in
  let exp_ba = ch * (bps / 8) in
  let s1 = ints_set(s, 7004, 1) in
  let s2 = ints_set(s1, 7006, afmt) in
  let s3 = ints_set(s2, 7007, ch) in
  let s4 = ints_set(s3, 7008, sr) in
  let s5 = ints_set(s4, 7009, ba) in
  let s6 = ints_set(s5, 7010, bps) in
  (csize < 40) ? set_err(s6, 12) :
  ((afmt != 1) && (afmt != 3)) ? set_err(s6, 13) :
  ((ch < 1) || (ch > 8)) ? set_err(s6, 14) :
  ((sr < 8000) || (sr > 384000)) ? set_err(s6, 15) :
  (is_valid_bps(bps) == 0) ? set_err(s6, 16) :
  (ba != exp_ba) ? set_err(s6, 17) :
  s6;

fn handle_fmt(s:ints, off:int, csize:int) -> ints =
  let seen = ints_get(s, 7004, 0) in
  (seen == 1) ? set_err(s, 11) : parse_fmt_fields(s, off, csize);

fn handle_data(s:ints, csize:int) -> ints =
  let seen = ints_get(s, 7005, 0) in
  let s1 = ints_set(s, 7005, 1) in
  let s2 = ints_set(s1, 7011, csize - 24) in
  (seen == 1) ? set_err(s2, 18) : s2;

fn dispatch_chunk(s:ints, off:int, csize:int) -> ints =
  let is_fmt = eq_guid_tag(s, off, 102, 109, 116, 32) in
  let is_data = eq_guid_tag(s, off, 100, 97, 116, 97) in
  (is_fmt == 1) ? handle_fmt(s, off, csize) :
  (is_data == 1) ? handle_data(s, csize) :
  s;

fn advance_chunk(s:ints, off:int, csize:int) -> ints =
  let cnt = ints_get(s, 7003, 0) + 1 in
  let stride = (csize + 7) - ((csize + 7) & 7) in
  let next_off = off + stride in
  let s1 = ints_set(s, 7003, cnt) in
  let s2 = ints_set(s1, 7002, next_off) in
  dispatch_chunk(s2, off, csize);

fn chunk_step_body(s:ints, off:int, blen:int) -> ints =
  let cnt = ints_get(s, 7003, 0) in
  let hi_zero = u32_is_zero(s, off + 20) in
  let csize = r_le32_pos(s, off + 16) in
  let stride = (csize + 7) - ((csize + 7) & 7) in
  ((off + 24) > blen) ? set_err(s, 6) :
  (cnt >= 16) ? set_err(s, 10) :
  (hi_zero != 1) ? set_err(s, 7) :
  (csize < 24) ? set_err(s, 8) :
  ((off + csize) > blen) ? set_err(s, 9) :
  ((off + stride) > blen) ? set_err(s, 9) :
  advance_chunk(s, off, csize);

fn chunk_step(s:ints, _i:int, _arg:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  let off = ints_get(s, 7002, 0) in
  let blen = ints_get(s, 7001, 0) in
  ((st != 0) || (off >= blen)) ? s : chunk_step_body(s, off, blen);

fn finalize_w64(s:ints) -> ints =
  let st = ints_get(s, 7000, 0) in
  let off = ints_get(s, 7002, 0) in
  let blen = ints_get(s, 7001, 0) in
  let fmt_s = ints_get(s, 7004, 0) in
  let data_s = ints_get(s, 7005, 0) in
  let ba = ints_get(s, 7009, 0) in
  let dpay = ints_get(s, 7011, 0) in
  (st != 0) ? s :
  (off != blen) ? set_err(s, 22) :
  (fmt_s != 1) ? set_err(s, 19) :
  (data_s != 1) ? set_err(s, 20) :
  ((ba <= 0) || ((dpay % ba) != 0)) ? set_err(s, 21) :
  s;

fn run_chunks(s:ints) -> ints =
  let s1 = iterate(chunk_step, 17, s, 0) in
  finalize_w64(s1);

fn validate_after_hdr(s:ints, blen:int) -> ints =
  let is_riff = eq_guid_riff(s, 0) in
  let hi_zero = u32_is_zero(s, 20) in
  let fsize = r_le32_pos(s, 16) in
  let is_wave = eq_guid_tag(s, 24, 119, 97, 118, 101) in
  (is_riff != 1) ? set_err(s, 2) :
  (hi_zero != 1) ? set_err(s, 3) :
  (fsize != blen) ? set_err(s, 4) :
  (is_wave != 1) ? set_err(s, 5) :
  run_chunks(s);

fn validate_w64(s:ints, blen:int) -> ints =
  let s0 = ints_set(s, 7000, 0) in
  let s1 = ints_set(s0, 7001, blen) in
  let s2 = ints_set(s1, 7002, 40) in
  let s3 = ints_set(s2, 7003, 0) in
  let s4 = ints_set(s3, 7004, 0) in
  let s5 = ints_set(s4, 7005, 0) in
  let s6 = ints_set(s5, 7006, 0) in
  let s7 = ints_set(s6, 7007, 0) in
  let s8 = ints_set(s7, 7008, 0) in
  let s9 = ints_set(s8, 7009, 0) in
  let s10 = ints_set(s9, 7010, 0) in
  let s11 = ints_set(s10, 7011, 0) in
  (blen < 40) ? set_err(s11, 1) : validate_after_hdr(s11, blen);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, (got == expected) ? 1 : 0);

fn chk_ok_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let st = ints_get(s, 7000, 0) in
  let got = ints_get(s, slot, 0) in
  ints_set(s, 7944 + idx, ((st == 0) && (got == expected)) ? 1 : 0);

fn w_junk24_step(s:ints, i:int, _arg:int) -> ints =
  w_junk_chunk(s, 80 + (i * 24), 24);

// --- Check groups (42 checks) ---

fn run_g1(s:ints) -> ints =
  // 0: valid PCM 16-bit stereo 48kHz
  let c0 = chk_eq(validate_w64(mk_valid_w64(s), 112), 0, 7000, 0) in
  // 1..5: parsed fields from c0
  let c1 = chk_eq(c0, 1, 7006, 1) in
  let c2 = chk_eq(c1, 2, 7007, 2) in
  let c3 = chk_eq(c2, 3, 7008, 48000) in
  let c4 = chk_eq(c3, 4, 7009, 4) in
  let c5 = chk_eq(c4, 5, 7010, 16) in
  // 6: valid IEEE_FLOAT (3) 32-bit mono 44100Hz
  let s6 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c5, 112), 40, 40, 3, 1, 44100, 4, 32), 80, 32) in
  let c6 = chk_ok_eq(validate_w64(s6, 112), 6, 7006, 3) in
  // 7: valid 8-bit 8-ch 8000Hz (min sr, max ch)
  let s7 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c6, 112), 40, 40, 1, 8, 8000, 8, 8), 80, 32) in
  let c7 = chk_ok_eq(validate_w64(s7, 112), 7, 7008, 8000) in
  // 8: valid 24-bit mono 384000Hz (max sr, payload=6 divisible by 3)
  let s8 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c7, 112), 40, 40, 1, 1, 384000, 3, 24), 80, 30) in
  let c8 = chk_ok_eq(validate_w64(s8, 112), 8, 7010, 24) in
  // 9: valid with data BEFORE fmt
  let s9 = w_fmt_chunk(w_data_chunk(w_w64_hdr(c8, 112), 40, 32), 72, 40, 1, 2, 48000, 4, 16) in
  let c9 = chk_eq(validate_w64(s9, 112), 9, 7000, 0) in
  // 10: valid with junk chunk (count=3)
  let s10 = w_data_chunk(w_junk_chunk(w_fmt_chunk(w_w64_hdr(c9, 136), 40, 40, 1, 2, 48000, 4, 16), 80, 24), 104, 32) in
  chk_ok_eq(validate_w64(s10, 136), 10, 7003, 3);

fn run_g2(s:ints) -> ints =
  // 11..12: truncated header
  let c11 = chk_eq(validate_w64(mk_valid_w64(s), 39), 11, 7000, 1) in
  let c12 = chk_eq(validate_w64(c11, 0), 12, 7000, 1) in
  // 13..14: bad riff GUID
  let c13 = chk_eq(validate_w64(ints_set(mk_valid_w64(c12), 0, 0), 112), 13, 7000, 2) in
  let c14 = chk_eq(validate_w64(ints_set(mk_valid_w64(c13), 15, 1), 112), 14, 7000, 2) in
  // 15: file_size high32 != 0 (anti-bomb)
  let c15 = chk_eq(validate_w64(ints_set(mk_valid_w64(c14), 20, 1), 112), 15, 7000, 3) in
  // 16..17: file_size mismatch
  let c16 = chk_eq(validate_w64(w_le64_lo(mk_valid_w64(c15), 16, 113), 112), 16, 7000, 4) in
  let c17 = chk_eq(validate_w64(w_le64_lo(mk_valid_w64(c16), 16, 111), 112), 17, 7000, 4) in
  // 18..19: bad wave GUID
  let c18 = chk_eq(validate_w64(ints_set(mk_valid_w64(c17), 24, 0), 112), 18, 7000, 5) in
  let c19 = chk_eq(validate_w64(ints_set(mk_valid_w64(c18), 39, 0), 112), 19, 7000, 5) in
  // 20: truncated chunk header (120B file, 8B trailing)
  chk_eq(validate_w64(w_le64_lo(mk_valid_w64(c19), 16, 120), 120), 20, 7000, 6);

fn run_g3(s:ints) -> ints =
  // 21: chunk size high32 != 0
  let c21 = chk_eq(validate_w64(ints_set(mk_valid_w64(s), 60, 1), 112), 21, 7000, 7) in
  // 22..23: chunk size < 24 (23 and 0)
  let c22 = chk_eq(validate_w64(w_le64_lo(mk_valid_w64(c21), 56, 23), 112), 22, 7000, 8) in
  let c23 = chk_eq(validate_w64(w_le64_lo(mk_valid_w64(c22), 56, 0), 112), 23, 7000, 8) in
  // 24: chunk overflow past buf_len
  let c24 = chk_eq(validate_w64(w_le64_lo(mk_valid_w64(c23), 96, 40), 112), 24, 7000, 9) in
  // 25: chunk count cap exceeded (> 16: 1 fmt + 16 junk = 17)
  let s25a = w_fmt_chunk(w_w64_hdr(c24, 464), 40, 40, 1, 2, 48000, 4, 16) in
  let s25b = iterate(w_junk24_step, 16, s25a, 0) in
  let c25 = chk_eq(validate_w64(s25b, 464), 25, 7000, 10) in
  // 26: duplicate fmt chunk
  let s26 = w_fmt_chunk(w_fmt_chunk(w_w64_hdr(c25, 120), 40, 40, 1, 2, 48000, 4, 16), 80, 40, 1, 2, 48000, 4, 16) in
  let c26 = chk_eq(validate_w64(s26, 120), 26, 7000, 11) in
  // 27: fmt chunk size < 40 (32B)
  let s27 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c26, 104), 40, 32, 1, 2, 48000, 4, 16), 72, 32) in
  let c27 = chk_eq(validate_w64(s27, 104), 27, 7000, 12) in
  // 28..29: bad audio_format (0, 2)
  let s28 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c27, 112), 40, 40, 0, 2, 48000, 4, 16), 80, 32) in
  let c28 = chk_eq(validate_w64(s28, 112), 28, 7000, 13) in
  let s29 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c28, 112), 40, 40, 2, 2, 48000, 4, 16), 80, 32) in
  let c29 = chk_eq(validate_w64(s29, 112), 29, 7000, 13) in
  // 30..31: bad channels (0, 9)
  let s30 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c29, 112), 40, 40, 1, 0, 48000, 0, 16), 80, 32) in
  let c30 = chk_eq(validate_w64(s30, 112), 30, 7000, 14) in
  let s31 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c30, 112), 40, 40, 1, 9, 48000, 18, 16), 80, 32) in
  chk_eq(validate_w64(s31, 112), 31, 7000, 14);

fn run_g4(s:ints) -> ints =
  // 32..33: bad sample_rate (7999, 384001)
  let s32 = w_data_chunk(w_fmt_chunk(w_w64_hdr(s, 112), 40, 40, 1, 2, 7999, 4, 16), 80, 32) in
  let c32 = chk_eq(validate_w64(s32, 112), 32, 7000, 15) in
  let s33 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c32, 112), 40, 40, 1, 2, 384001, 4, 16), 80, 32) in
  let c33 = chk_eq(validate_w64(s33, 112), 33, 7000, 15) in
  // 34..35: bad bits_per_sample (12, 64)
  let s34 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c33, 112), 40, 40, 1, 2, 48000, 4, 12), 80, 32) in
  let c34 = chk_eq(validate_w64(s34, 112), 34, 7000, 16) in
  let s35 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c34, 112), 40, 40, 1, 2, 48000, 16, 64), 80, 32) in
  let c35 = chk_eq(validate_w64(s35, 112), 35, 7000, 16) in
  // 36: bad block_align (5 instead of 4)
  let s36 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c35, 112), 40, 40, 1, 2, 48000, 5, 16), 80, 32) in
  let c36 = chk_eq(validate_w64(s36, 112), 36, 7000, 17) in
  // 37: duplicate data chunk
  let s37 = w_data_chunk(w_data_chunk(w_fmt_chunk(w_w64_hdr(c36, 136), 40, 40, 1, 2, 48000, 4, 16), 80, 24), 104, 32) in
  let c37 = chk_eq(validate_w64(s37, 136), 37, 7000, 18) in
  // 38: missing fmt chunk
  let s38 = w_data_chunk(w_w64_hdr(c37, 72), 40, 32) in
  let c38 = chk_eq(validate_w64(s38, 72), 38, 7000, 19) in
  // 39: missing data chunk
  let s39 = w_fmt_chunk(w_w64_hdr(c38, 80), 40, 40, 1, 2, 48000, 4, 16) in
  let c39 = chk_eq(validate_w64(s39, 80), 39, 7000, 20) in
  // 40: data payload not divisible by block_align (payload=6 % 4 != 0)
  let s40 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c39, 112), 40, 40, 1, 2, 48000, 4, 16), 80, 30) in
  let c40 = chk_eq(validate_w64(s40, 112), 40, 7000, 21) in
  // 41: zero data payload (chunk_size=24) with valid fmt is accepted (0 % 4 == 0)
  let s41 = w_data_chunk(w_fmt_chunk(w_w64_hdr(c40, 104), 40, 40, 1, 2, 48000, 4, 16), 80, 24) in
  chk_eq(validate_w64(s41, 104), 41, 7000, 0);

fn inc_slot(s:ints, slot:int) -> ints =
  let cur = ints_get(s, slot, 0) in
  ints_set(s, slot, cur + 1);

fn sum_step(s:ints, i:int, _arg:int) -> ints =
  let v = ints_get(s, 7944 + i, 0) in
  (v == 1) ? inc_slot(s, 7936) : inc_slot(s, 7937);

fn finalize(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 7936, 0), 7937, 0) in
  let s2 = iterate(sum_step, 42, s1, 0) in
  let p = ints_get(s2, 7936, 0) in
  let f = ints_get(s2, 7937, 0) in
  let s3 = ints_set(s2, 7938, 42) in
  let s4 = ints_set(s3, 7939, ((p == 42) && (f == 0)) ? 1 : 0) in
  let s5 = ints_set(s4, 7940, 0) in
  let s6 = ints_set(s5, 7941, 0) in
  let s7 = ints_set(s6, 7942, 0) in
  ints_set(s7, 7943, 0);

fn main(s:ints) -> ints =
  finalize(run_g4(run_g3(run_g2(run_g1(s)))));
