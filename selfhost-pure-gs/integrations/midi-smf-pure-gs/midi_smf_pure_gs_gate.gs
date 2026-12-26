// Pure-GS zero-libc Standard MIDI File (SMF) parser & security guard gate
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
//
// Memory map (geo=8192):
//   0..1023     : input byte buffer (1 byte per int slot, 0..255)
//   1024..1055  : parser state / output summary
//     1024: ok (1=valid, 0=invalid)
//     1025: err_code (0=OK, 1..26=specific rejection)
//     1026: format (0, 1, 2)
//     1027: ntrks
//     1028: division (16-bit BE)
//     1029: division_is_smpte (1 if bit15 set, 0 if PPQN)
//     1030: tracks_parsed
//     1031: total_events
//     1032: max_track_events
//     1033: eot_count
//     1034: pos (current byte offset)
//     1035: len (total input length)
//     1036: running_status
//     1037: cur_trk_events
//     1038: cur_trk_end
//     1039: cur_trk_eot_seen
//     1040: cur_trk_active
//     1041: chunks_active
//     1042: meta_count
//     1043: sysex_count
//     1044: chan_count
//   7936..7985  : test harness result slots
//     7936: overall (1/0)
//     7937: passed
//     7938: total (42)
//     7939: first_fail (1-based or 0)
//     7940: g1 (header & chunk framing)
//     7941: g2 (VLQ, events, running status, EOT)
//     7942: g3 (anti-DoS caps, truncation, trailing garbage, boundary)
//     7943: magic (0x4D546864 = 1297377380)
//     7944..7985: per-test ok (1/0)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put2(s:ints, off:int, b0:int, b1:int) -> ints =
  let s1 = w(s, off, b0) in
  w(s1, off + 1, b1);

fn put4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = put2(s, off, b0, b1) in
  put2(s1, off + 2, b2, b3);

fn read_be16(s:ints, off:int) -> int =
  (r(s, off) << 8) | r(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  r(s, off) < 128 ? 1 : 0;

fn read_be32_pos(s:ints, off:int) -> int =
  ((r(s, off) & 127) << 24) | (r(s, off + 1) << 16) | (r(s, off + 2) << 8) | r(s, off + 3);

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_all(s:ints) -> ints = iterate(clr_step, 1056, s, 0);

// Magic checks: "MThd" = 0x4D 0x54 0x68 0x64, "MTrk" = 0x4D 0x54 0x72 0x6B
fn is_mthd(s:ints, off:int) -> int =
  (r(s, off) == 77) ?
    ((r(s, off + 1) == 84) ?
      ((r(s, off + 2) == 104) ?
        ((r(s, off + 3) == 100) ? 1 : 0) : 0) : 0) : 0;

fn is_mtrk(s:ints, off:int) -> int =
  (r(s, off) == 77) ?
    ((r(s, off + 1) == 84) ?
      ((r(s, off + 2) == 114) ?
        ((r(s, off + 3) == 107) ? 1 : 0) : 0) : 0) : 0;

// Canonical MIDI Variable-Length Quantity (1..4 bytes).
fn vlq_len(s:ints, off:int, end_off:int) -> int =
  off >= end_off ? 0 :
  let b0 = r(s, off) in
  (b0 & 128) == 0 ? 1 :
  (b0 == 128 ? 0 :
  (off + 1 >= end_off ? 0 :
  let b1 = r(s, off + 1) in
  (b1 & 128) == 0 ? 2 :
  (off + 2 >= end_off ? 0 :
  let b2 = r(s, off + 2) in
  (b2 & 128) == 0 ? 3 :
  (off + 3 >= end_off ? 0 :
  let b3 = r(s, off + 3) in
  (b3 & 128) == 0 ? 4 : 0))));

fn vlq_val(s:ints, off:int, n:int) -> int =
  n == 1 ? (r(s, off) & 127) :
  n == 2 ? (((r(s, off) & 127) << 7) | (r(s, off + 1) & 127)) :
  n == 3 ? (((r(s, off) & 127) << 14) | ((r(s, off + 1) & 127) << 7) | (r(s, off + 2) & 127)) :
  n == 4 ? (((r(s, off) & 127) << 21) | ((r(s, off + 1) & 127) << 14) | ((r(s, off + 2) & 127) << 7) | (r(s, off + 3) & 127)) :
  0;

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? s :
  let s1 = w(s, 1024, 0) in
  let s2 = w(s1, 1025, code) in
  let s3 = w(s2, 1040, 0) in
  w(s3, 1041, 0);

fn __l_parse_mthd_ok(s:ints, len:int, fmt:int, ntrks:int, div:int) -> ints =
  let smpte = (div & 32768) != 0 ? 1 : 0 in
  let s1 = w(s, 1024, 1) in
  let s2 = w(s1, 1025, 0) in
  let s3 = w(s2, 1026, fmt) in
  let s4 = w(s3, 1027, ntrks) in
  let s5 = w(s4, 1028, div) in
  let s6 = w(s5, 1029, smpte) in
  let s7 = w(s6, 1034, 14) in
  let s8 = w(s7, 1035, len) in
  w(s8, 1041, 1);

fn parse_mthd(s:ints, len:int) -> ints =
  len < 14 ? __l_fail(w(s, 1024, 1), 1) :
  is_mthd(s, 0) == 0 ? __l_fail(w(s, 1024, 1), 2) :
  be32_hi_ok(s, 4) == 0 ? __l_fail(w(s, 1024, 1), 3) :
  let hlen = read_be32_pos(s, 4) in
  hlen != 6 ? __l_fail(w(s, 1024, 1), 3) :
  let fmt = read_be16(s, 8) in
  fmt > 2 ? __l_fail(w(s, 1024, 1), 4) :
  let ntrks = read_be16(s, 10) in
  (ntrks < 1 || ntrks > 16) ? __l_fail(w(s, 1024, 1), 5) :
  (fmt == 0 && ntrks != 1) ? __l_fail(w(s, 1024, 1), 6) :
  let div = read_be16(s, 12) in
  div == 0 ? __l_fail(w(s, 1024, 1), 7) :
  __l_parse_mthd_ok(s, len, fmt, ntrks, div);

fn __l_ev_meta_eot_w(s:ints, next_pos:int, new_tot:int, new_te:int, new_mcnt:int, new_eotc:int, new_trks:int, new_mx:int) -> ints =
  let s1 = w(s, 1034, next_pos) in
  let s2 = w(s1, 1031, new_tot) in
  let s3 = w(s2, 1037, new_te) in
  let s4 = w(s3, 1042, new_mcnt) in
  let s5 = w(s4, 1033, new_eotc) in
  let s6 = w(s5, 1039, 1) in
  let s7 = w(s6, 1040, 0) in
  let s8 = w(s7, 1030, new_trks) in
  w(s8, 1032, new_mx);

fn __l_ev_meta_eot(s:ints, next_pos:int, end_off:int, mlen:int, tot:int, te:int, mcnt:int, eotc:int) -> ints =
  mlen != 0 ? __l_fail(s, 16) :
  next_pos != end_off ? __l_fail(s, 17) :
  let trks = r(s, 1030) in
  let mx = r(s, 1032) in
  let new_te = te + 1 in
  let new_mx = new_te > mx ? new_te : mx in
  __l_ev_meta_eot_w(s, next_pos, tot + 1, new_te, mcnt + 1, eotc + 1, trks + 1, new_mx);

fn __l_ev_meta_other(s:ints, next_pos:int, tot:int, te:int, mcnt:int) -> ints =
  let s1 = w(s, 1034, next_pos) in
  let s2 = w(s1, 1031, tot + 1) in
  let s3 = w(s2, 1037, te + 1) in
  let s4 = w(s3, 1042, mcnt + 1) in
  w(s4, 1036, 0);

fn __l_ev_meta(s:ints, pos:int, end_off:int) -> ints =
  pos + 1 >= end_off ? __l_fail(s, 13) :
  let mtype = r(s, pos + 1) in
  mtype >= 128 ? __l_fail(s, 14) :
  let ln = vlq_len(s, pos + 2, end_off) in
  ln == 0 ? __l_fail(s, 15) :
  let mlen = vlq_val(s, pos + 2, ln) in
  let data_off = pos + 2 + ln in
  (mlen < 0 || mlen > 256 || data_off + mlen > end_off) ? __l_fail(s, 15) :
  let tot = r(s, 1031) in
  let te = r(s, 1037) in
  let mcnt = r(s, 1042) in
  let eotc = r(s, 1033) in
  mtype == 47 ? __l_ev_meta_eot(s, data_off + mlen, end_off, mlen, tot, te, mcnt, eotc) :
  __l_ev_meta_other(s, data_off + mlen, tot, te, mcnt);

fn __l_ev_sysex(s:ints, pos:int, end_off:int) -> ints =
  let ln = vlq_len(s, pos + 1, end_off) in
  ln == 0 ? __l_fail(s, 18) :
  let slen = vlq_val(s, pos + 1, ln) in
  let data_off = pos + 1 + ln in
  (slen < 0 || slen > 256 || data_off + slen > end_off) ? __l_fail(s, 18) :
  let tot = r(s, 1031) in
  let te = r(s, 1037) in
  let scnt = r(s, 1043) in
  let s1 = w(s, 1034, data_off + slen) in
  let s2 = w(s1, 1031, tot + 1) in
  let s3 = w(s2, 1037, te + 1) in
  let s4 = w(s3, 1043, scnt + 1) in
  w(s4, 1036, 0);

fn __l_chan_dlen(hi:int) -> int =
  (hi == 192 || hi == 208) ? 1 : 2;

fn __l_ev_chan(s:ints, pos:int, end_off:int, status:int, is_new:int) -> ints =
  let hi = status & 240 in
  let dlen = __l_chan_dlen(hi) in
  let d_off = is_new == 1 ? pos + 1 : pos in
  d_off + dlen > end_off ? __l_fail(s, 19) :
  let d0 = r(s, d_off) in
  d0 >= 128 ? __l_fail(s, 20) :
  (dlen == 2 && r(s, d_off + 1) >= 128) ? __l_fail(s, 20) :
  let tot = r(s, 1031) in
  let te = r(s, 1037) in
  let ccnt = r(s, 1044) in
  let s1 = w(s, 1034, d_off + dlen) in
  let s2 = w(s1, 1031, tot + 1) in
  let s3 = w(s2, 1037, te + 1) in
  let s4 = w(s3, 1044, ccnt + 1) in
  w(s4, 1036, status);

fn __l_parse_ev(s:ints) -> ints =
  let pos = r(s, 1034) in
  let end_off = r(s, 1038) in
  let te = r(s, 1037) in
  te >= 64 ? __l_fail(s, 21) :
  pos >= end_off ? __l_fail(s, 11) :
  let dlen = vlq_len(s, pos, end_off) in
  dlen == 0 ? __l_fail(s, 12) :
  let epos = pos + dlen in
  epos >= end_off ? __l_fail(s, 11) :
  let b = r(s, epos) in
  b == 255 ? __l_ev_meta(s, epos, end_off) :
  (b == 240 || b == 247) ? __l_ev_sysex(s, epos, end_off) :
  (b >= 128 && b <= 239) ? __l_ev_chan(s, epos, end_off, b, 1) :
  b >= 241 ? __l_fail(s, 22) :
  let rs = r(s, 1036) in
  (rs >= 128 && rs <= 239) ? __l_ev_chan(s, epos, end_off, rs, 0) :
  __l_fail(s, 23);

fn __l_parse_chunk(s:ints) -> ints =
  let trks_done = r(s, 1030) in
  let ntrks = r(s, 1027) in
  let pos = r(s, 1034) in
  let len = r(s, 1035) in
  trks_done >= ntrks ?
    (pos == len ? w(s, 1041, 0) : __l_fail(s, 24)) :
  pos + 8 > len ? __l_fail(s, 8) :
  is_mtrk(s, pos) == 0 ? __l_fail(s, 9) :
  be32_hi_ok(s, pos + 4) == 0 ? __l_fail(s, 10) :
  let clen = read_be32_pos(s, pos + 4) in
  (clen < 3 || pos + 8 + clen > len) ? __l_fail(s, 10) :
  let s1 = w(s, 1034, pos + 8) in
  let s2 = w(s1, 1038, pos + 8 + clen) in
  let s3 = w(s2, 1036, 0) in
  let s4 = w(s3, 1037, 0) in
  let s5 = w(s4, 1039, 0) in
  w(s5, 1040, 1);

fn smf_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) == 0 ? s :
  r(s, 1041) == 0 ? s :
  r(s, 1040) == 1 ? __l_parse_ev(s) :
  __l_parse_chunk(s);

fn __l_finalize_smf(s:ints) -> ints =
  r(s, 1024) == 0 ? s :
  r(s, 1030) != r(s, 1027) ? __l_fail(s, 25) :
  r(s, 1033) != r(s, 1027) ? __l_fail(s, 26) :
  r(s, 1034) != r(s, 1035) ? __l_fail(s, 24) :
  s;

fn parse_smf(s:ints, len:int) -> ints =
  let s1 = parse_mthd(s, len) in
  let s2 = iterate(smf_step, 1080, s1, 0) in
  __l_finalize_smf(s2);

// =========================================================================
// Test harness builders (purely in slots 0..1023)
// =========================================================================

fn set_mthd(s:ints, fmt:int, ntrks:int, div:int) -> ints =
  let s1 = put4(s, 0, 77, 84, 104, 100) in
  let s2 = put4(s1, 4, 0, 0, 0, 6) in
  let s3 = put2(s2, 8, (fmt >> 8) & 255, fmt & 255) in
  let s4 = put2(s3, 10, (ntrks >> 8) & 255, ntrks & 255) in
  put2(s4, 12, (div >> 8) & 255, div & 255);

fn set_mtrk_hdr(s:ints, off:int, clen:int) -> ints =
  let s1 = put4(s, off, 77, 84, 114, 107) in
  put4(s1, off + 4, (clen >> 24) & 127, (clen >> 16) & 255, (clen >> 8) & 255, clen & 255);

fn put_eot(s:ints, off:int) -> ints =
  put4(s, off, 0, 255, 47, 0);

fn mk_min_smf(s:ints) -> ints =
  let s0 = clr_all(s) in
  let s1 = set_mthd(s0, 0, 1, 480) in
  let s2 = set_mtrk_hdr(s1, 14, 4) in
  put_eot(s2, 22);

fn put_note_on(s:ints, off:int, d:int, key:int, vel:int) -> ints =
  put4(s, off, d, 144, key, vel);

fn add_note_step(s:ints, i:int, base:int) -> ints =
  put_note_on(s, base + i * 4, 0, 60, 100);

fn add_trk_step(s:ints, i:int, dummy:int) -> ints =
  let off = 14 + i * 12 in
  let s1 = set_mtrk_hdr(s, off, 4) in
  put_eot(s1, off + 8);

fn __l_rec_write(s:ints, tid:int, ok:int, tot:int, p:int, ff:int) -> ints =
  let s1 = w(s, 7943 + tid, ok) in
  let s2 = w(s1, 7938, tot + 1) in
  let s3 = w(s2, 7937, p + ok) in
  (ok == 0 ? (ff == 0 ? w(s3, 7939, tid) : s3) : s3);

fn rec_res(s:ints, tid:int, ok:int) -> ints =
  let tot = r(s, 7938) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  __l_rec_write(s, tid, ok, tot, p, ff);

fn __l_chk_err(s:ints, tid:int, exp_err:int) -> ints =
  let v_ok = r(s, 1024) in
  let v_err = r(s, 1025) in
  let ok = v_ok == 0 ? (v_err == exp_err ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn __l_chk_ok(s:ints, tid:int, exp_ev:int) -> ints =
  let v_ok = r(s, 1024) in
  let v_err = r(s, 1025) in
  let v_ev = r(s, 1031) in
  let ok = v_ok == 1 ? (v_err == 0 ? (v_ev == exp_ev ? 1 : 0) : 0) : 0 in
  rec_res(s, tid, ok);

fn __l_chk_smpte(s:ints, tid:int) -> ints =
  let v_ok = r(s, 1024) in
  let v_sm = r(s, 1029) in
  let ok = v_ok == 1 ? (v_sm == 1 ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn check_err(s:ints, tid:int, len:int, exp_err:int) -> ints =
  __l_chk_err(parse_smf(s, len), tid, exp_err);

fn check_ok(s:ints, tid:int, len:int, exp_ev:int) -> ints =
  __l_chk_ok(parse_smf(s, len), tid, exp_ev);

// Group 1: Header & Chunk framing (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = check_ok(mk_min_smf(s), 1, 26, 1) in
  let s2a = set_mthd(clr_all(s1), 1, 2, 960) in
  let s2b = iterate(add_trk_step, 2, s2a, 0) in
  let s2 = check_ok(s2b, 2, 38, 2) in
  let s3a = set_mthd(clr_all(s2), 2, 3, 480) in
  let s3b = iterate(add_trk_step, 3, s3a, 0) in
  let s3 = check_ok(s3b, 3, 50, 3) in
  let s4a = set_mthd(mk_min_smf(s3), 0, 1, 59176) in
  let s4 = __l_chk_smpte(parse_smf(s4a, 26), 4) in
  let s5 = check_err(mk_min_smf(s4), 5, 13, 1) in
  let s6a = w(mk_min_smf(s5), 0, 88) in
  let s6 = check_err(s6a, 6, 26, 2) in
  let s7a = put4(mk_min_smf(s6), 4, 0, 0, 0, 7) in
  check_err(s7a, 7, 26, 3);

fn run_g1_b(s:ints) -> ints =
  let s8a = put4(mk_min_smf(s), 4, 128, 0, 0, 6) in
  let s8 = check_err(s8a, 8, 26, 3) in
  let s9a = set_mthd(mk_min_smf(s8), 3, 1, 480) in
  let s9 = check_err(s9a, 9, 26, 4) in
  let s10a = set_mthd(mk_min_smf(s9), 1, 0, 480) in
  let s10 = check_err(s10a, 10, 26, 5) in
  let s11a = set_mthd(mk_min_smf(s10), 1, 17, 480) in
  let s11 = check_err(s11a, 11, 26, 5) in
  let s12a = set_mthd(mk_min_smf(s11), 0, 2, 480) in
  let s12 = check_err(s12a, 12, 26, 6) in
  let s13a = set_mthd(mk_min_smf(s12), 0, 1, 0) in
  let s13 = check_err(s13a, 13, 26, 7) in
  let s14a = w(mk_min_smf(s13), 14, 88) in
  check_err(s14a, 14, 26, 9);

// Group 2: VLQ, events, running status, Meta/SysEx, EOT (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s15a = set_mtrk_hdr(mk_min_smf(s), 14, 12) in
  let s15b = put_note_on(s15a, 22, 0, 60, 100) in
  let s15c = put4(s15b, 26, 64, 128, 60, 0) in
  let s15d = put_eot(s15c, 30) in
  let s15 = check_ok(s15d, 15, 34, 3) in
  let s16a = set_mtrk_hdr(mk_min_smf(s15), 14, 8) in
  let s16b = put2(s16a, 22, 129, 0) in
  let s16c = put2(s16b, 24, 192, 5) in
  let s16d = put_eot(s16c, 26) in
  let s16 = check_ok(s16d, 16, 30, 2) in
  let s17a = set_mtrk_hdr(mk_min_smf(s16), 14, 7) in
  let s17b = put4(s17a, 22, 129, 128, 128, 0) in
  let s17c = put4(s17b, 26, 255, 47, 0, 0) in
  let s17 = check_ok(s17c, 17, 29, 1) in
  let s18a = set_mtrk_hdr(mk_min_smf(s17), 14, 5) in
  let s18b = put4(s18a, 22, 128, 0, 255, 47) in
  let s18c = w(s18b, 26, 0) in
  let s18 = check_err(s18c, 18, 27, 12) in
  let s19a = set_mtrk_hdr(mk_min_smf(s18), 14, 8) in
  let s19b = put4(s19a, 22, 129, 129, 129, 129) in
  let s19c = put4(s19b, 26, 0, 255, 47, 0) in
  let s19 = check_err(s19c, 19, 30, 12) in
  let s20a = set_mtrk_hdr(mk_min_smf(s19), 14, 11) in
  let s20b = put_note_on(s20a, 22, 0, 60, 100) in
  let s20c = put2(s20b, 26, 10, 64) in
  let s20d = w(s20c, 28, 90) in
  let s20e = put_eot(s20d, 29) in
  let s20 = check_ok(s20e, 20, 33, 3) in
  let s21a = set_mtrk_hdr(mk_min_smf(s20), 14, 10) in
  let s21b = put2(s21a, 22, 0, 192) in
  let s21c = put2(s21b, 24, 10, 0) in
  let s21d = put2(s21c, 26, 208, 64) in
  let s21e = put_eot(s21d, 28) in
  check_ok(s21e, 21, 32, 3);

fn run_g2_b(s:ints) -> ints =
  let s22a = set_mtrk_hdr(mk_min_smf(s), 14, 11) in
  let s22b = put4(s22a, 22, 0, 255, 81, 3) in
  let s22c = put2(s22b, 26, 7, 161) in
  let s22d = w(s22c, 28, 32) in
  let s22e = put_eot(s22d, 29) in
  let s22 = check_ok(s22e, 22, 33, 2) in
  let s23a = set_mtrk_hdr(mk_min_smf(s22), 14, 10) in
  let s23b = put4(s23a, 22, 0, 240, 3, 126) in
  let s23c = put2(s23b, 26, 127, 247) in
  let s23d = put_eot(s23c, 28) in
  let s23 = check_ok(s23d, 23, 32, 2) in
  let s24a = set_mtrk_hdr(mk_min_smf(s23), 14, 4) in
  let s24b = put_note_on(s24a, 22, 0, 60, 100) in
  let s24 = check_err(s24b, 24, 26, 11) in
  let s25a = set_mtrk_hdr(mk_min_smf(s24), 14, 5) in
  let s25b = put4(s25a, 22, 0, 255, 47, 1) in
  let s25c = w(s25b, 26, 0) in
  let s25 = check_err(s25c, 25, 27, 16) in
  let s26a = set_mtrk_hdr(mk_min_smf(s25), 14, 8) in
  let s26b = put_eot(s26a, 22) in
  let s26c = put_note_on(s26b, 26, 0, 60, 100) in
  let s26 = check_err(s26c, 26, 30, 17) in
  let s27a = set_mtrk_hdr(mk_min_smf(s26), 14, 6) in
  let s27b = put2(s27a, 22, 0, 241) in
  let s27c = put_eot(s27b, 24) in
  let s27 = check_err(s27c, 27, 28, 22) in
  let s28a = set_mtrk_hdr(mk_min_smf(s27), 14, 6) in
  let s28b = put2(s28a, 22, 0, 60) in
  let s28c = put_eot(s28b, 24) in
  check_err(s28c, 28, 28, 23);

// Group 3: Anti-DoS caps, truncation, trailing garbage, boundary (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s29a = set_mthd(clr_all(s), 1, 16, 480) in
  let s29b = iterate(add_trk_step, 16, s29a, 0) in
  let s29 = check_ok(s29b, 29, 14 + 16 * 12, 16) in
  let s30a = set_mtrk_hdr(mk_min_smf(s29), 14, 64 * 4 + 4) in
  let s30b = iterate(add_note_step, 64, s30a, 22) in
  let s30c = put_eot(s30b, 22 + 64 * 4) in
  let s30 = check_err(s30c, 30, 22 + 64 * 4 + 4, 21) in
  let s31a = set_mtrk_hdr(mk_min_smf(s30), 14, 63 * 4 + 4) in
  let s31b = iterate(add_note_step, 63, s31a, 22) in
  let s31c = put_eot(s31b, 22 + 63 * 4) in
  let s31 = check_ok(s31c, 31, 22 + 63 * 4 + 4, 64) in
  let s32a = w(mk_min_smf(s31), 26, 170) in
  let s32 = check_err(s32a, 32, 27, 24) in
  let s33a = mk_min_smf(s32) in
  let s33 = check_err(s33a, 33, 20, 8) in
  let s34a = set_mtrk_hdr(mk_min_smf(s33), 14, 5) in
  let s34 = check_err(s34a, 34, 26, 10) in
  let s35a = put4(mk_min_smf(s34), 18, 128, 0, 0, 4) in
  check_err(s35a, 35, 26, 10);

fn run_g3_b(s:ints) -> ints =
  let s36a = set_mtrk_hdr(mk_min_smf(s), 14, 2) in
  let s36 = check_err(s36a, 36, 24, 10) in
  let s37a = set_mtrk_hdr(mk_min_smf(s36), 14, 8) in
  let s37b = put4(s37a, 22, 0, 255, 81, 10) in
  let s37c = put4(s37b, 26, 0, 0, 0, 0) in
  let s37 = check_err(s37c, 37, 30, 15) in
  let s38a = set_mtrk_hdr(mk_min_smf(s37), 14, 4) in
  let s38b = put4(s38a, 22, 0, 255, 128, 0) in
  let s38 = check_err(s38b, 38, 26, 14) in
  let s39a = set_mtrk_hdr(mk_min_smf(s38), 14, 5) in
  let s39b = put4(s39a, 22, 0, 240, 20, 0) in
  let s39 = check_err(s39b, 39, 27, 18) in
  let s40a = set_mtrk_hdr(mk_min_smf(s39), 14, 8) in
  let s40b = put_note_on(s40a, 22, 0, 130, 100) in
  let s40c = put_eot(s40b, 26) in
  let s40 = check_err(s40c, 40, 30, 20) in
  let s41a = set_mtrk_hdr(mk_min_smf(s40), 14, 3) in
  let s41b = put2(s41a, 22, 0, 144) in
  let s41c = w(s41b, 24, 60) in
  let s41 = check_err(s41c, 41, 25, 19) in
  let s42a = set_mtrk_hdr(mk_min_smf(s41), 14, 15) in
  let s42b = put_note_on(s42a, 22, 0, 60, 100) in
  let s42c = put4(s42b, 26, 0, 255, 81, 0) in
  let s42d = put2(s42c, 30, 0, 64) in
  let s42e = w(s42d, 32, 90) in
  let s42f = put_eot(s42e, 33) in
  check_err(s42f, 42, 37, 23);

fn grp_ok(s:ints, start:int) -> int =
  (r(s, start) & r(s, start + 1) & r(s, start + 2) & r(s, start + 3) &
   r(s, start + 4) & r(s, start + 5) & r(s, start + 6) & r(s, start + 7) &
   r(s, start + 8) & r(s, start + 9) & r(s, start + 10) & r(s, start + 11) &
   r(s, start + 12) & r(s, start + 13));

fn finalize(s:ints) -> ints =
  let g1 = grp_ok(s, 7944) in
  let g2 = grp_ok(s, 7958) in
  let g3 = grp_ok(s, 7972) in
  let tot = r(s, 7938) in
  let p = r(s, 7937) in
  let ov = tot == 42 ? (p == 42 ? (g1 == 1 ? (g2 == 1 ? (g3 == 1 ? 1 : 0) : 0) : 0) : 0) : 0 in
  let s1 = w(s, 7936, ov) in
  let s2 = w(s1, 7940, g1) in
  let s3 = w(s2, 7941, g2) in
  let s4 = w(s3, 7942, g3) in
  w(s4, 7943, 1297377380);

fn main(s:ints) -> ints =
  let s0 = w(s, 7936, 0) in
  let s0a = w(s0, 7937, 0) in
  let s0b = w(s0a, 7938, 0) in
  let s1 = w(s0b, 7939, 0) in
  let s2 = run_g1_a(s1) in
  let s3 = run_g1_b(s2) in
  let s4 = run_g2_a(s3) in
  let s5 = run_g2_b(s4) in
  let s6 = run_g3_a(s5) in
  let s7 = run_g3_b(s6) in
  finalize(s7);
