// Pure-GS zero-libc PC Engine / CD-ROM .cue text descriptor & track/INDEX
// MM:SS:FF validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass, fail, file_ok, trk_ok, idx_ok, magic="CUE1"]
//   1024..1535 : .cue ASCII byte buffer (1 byte per int slot)
//   2048..2063 : line start offsets (up to 16 lines)
//   2064..2079 : line lengths (up to 16 lines)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7898..7914 : parser state
//     7898: buf_len
//     7899: err (0=ok)
//     7900: line_count
//     7901: cur_start
//     7902: in_line
//     7903: seen_file
//     7904: seen_track
//     7905: last_track
//     7906: last_msf
//     7907: q_state (0=outside, 1=inside quotes)
//     7908: q_len (current quoted filename length)
//     7909: q_prev (previous char inside quotes)
//     7910: det_sum
//     7911: pass_count
//     7912: q_err (0=ok, 3=bad filename)
//     7913: q_seen (number of quoted strings closed)
//     7914: write_pos (for test builders)
// Error codes:
//   0=ok, 1=empty_or_no_file, 2=bad_file_syntax, 3=bad_filename,
//   4=bad_track_num_or_order, 5=dup_or_dec_track, 6=bad_track_mode,
//   7=bad_index_num_or_order, 8=bad_msf, 9=dec_msf, 10=unknown_directive

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn push_b(s:ints, ch:int) -> ints =
  let p = r(s, 7914) in
  let s1 = w(s, 1024 + p, ch & 255) in
  w(s1, 7914, p + 1);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  let s1 = w(s, 1024 + i, 0) in
  let slot = (i < 16) ? i : 15 in
  let o1 = r(s1, 2048 + slot) in
  let o2 = r(s1, 2064 + slot) in
  let s2 = w(s1, 2048 + slot, (i < 16) ? 0 : o1) in
  w(s2, 2064 + slot, (i < 16) ? 0 : o2);

fn reset_buf(s:ints) -> ints =
  let s0 = iterate(zero_buf_step, 256, s, 0) in
  let s1 = w(s0, 7898, 0) in
  let s2 = w(s1, 7899, 0) in
  let s3 = w(s2, 7900, 0) in
  let s4 = w(s3, 7901, 0) in
  let s5 = w(s4, 7902, 0) in
  let s6 = w(s5, 7903, 0) in
  let s7 = w(s6, 7904, 0) in
  let s8 = w(s7, 7905, 0) in
  let s9 = w(s8, 7906, -1) in
  let s10 = w(s9, 7907, 0) in
  let s11 = w(s10, 7908, 0) in
  let s12 = w(s11, 7909, 0) in
  let s13 = w(s12, 7912, 0) in
  let s14 = w(s13, 7913, 0) in
  w(s14, 7914, 0);

fn is_dig(ch:int) -> int = (ch >= 48 && ch <= 57) ? 1 : 0;
fn rd_2d(s:ints, off:int) -> int =
  let d0 = b(s, off) in
  let d1 = b(s, off + 1) in
  let ok = is_dig(d0) * is_dig(d1) in
  (ok == 1) ? ((d0 - 48) * 10 + (d1 - 48)) : -1;

fn trim_l(s:ints, st:int, en:int) -> int =
  let c0 = (st < en && b(s, st) == 32) ? 1 : 0 in
  let st1 = st + c0 in
  let c1 = (st1 < en && b(s, st1) == 32) ? 1 : 0 in
  let st2 = st1 + c1 in
  let c2 = (st2 < en && b(s, st2) == 32) ? 1 : 0 in
  let st3 = st2 + c2 in
  let c3 = (st3 < en && b(s, st3) == 32) ? 1 : 0 in
  st3 + c3;

fn is_file_kw(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 70) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 73) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 76) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 69) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 32) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4;

fn is_track_kw(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 84) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 82) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 65) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 67) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 75) ? 1 : 0 in
  let c5 = (b(s, off + 5) == 32) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5;

fn is_index_kw(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 73) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 78) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 68) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 69) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 88) ? 1 : 0 in
  let c5 = (b(s, off + 5) == 32) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5;

fn is_bin(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 66) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 73) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 78) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 65) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 82) ? 1 : 0 in
  let c5 = (b(s, off + 5) == 89) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5;

fn is_wave(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 87) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 65) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 86) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 69) ? 1 : 0 in
  c0 * c1 * c2 * c3;

fn is_m1_2048(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 77) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 79) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 68) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 69) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 49) ? 1 : 0 in
  let c5 = (b(s, off + 5) == 47) ? 1 : 0 in
  let c6 = (b(s, off + 6) == 50) ? 1 : 0 in
  let c7 = (b(s, off + 7) == 48) ? 1 : 0 in
  let c8 = (b(s, off + 8) == 52) ? 1 : 0 in
  let c9 = (b(s, off + 9) == 56) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5 * c6 * c7 * c8 * c9;

fn is_m1_2352(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 77) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 79) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 68) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 69) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 49) ? 1 : 0 in
  let c5 = (b(s, off + 5) == 47) ? 1 : 0 in
  let c6 = (b(s, off + 6) == 50) ? 1 : 0 in
  let c7 = (b(s, off + 7) == 51) ? 1 : 0 in
  let c8 = (b(s, off + 8) == 53) ? 1 : 0 in
  let c9 = (b(s, off + 9) == 50) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5 * c6 * c7 * c8 * c9;

fn is_m2_2352(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 77) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 79) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 68) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 69) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 50) ? 1 : 0 in
  let c5 = (b(s, off + 5) == 47) ? 1 : 0 in
  let c6 = (b(s, off + 6) == 50) ? 1 : 0 in
  let c7 = (b(s, off + 7) == 51) ? 1 : 0 in
  let c8 = (b(s, off + 8) == 53) ? 1 : 0 in
  let c9 = (b(s, off + 9) == 50) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5 * c6 * c7 * c8 * c9;

fn is_audio(s:ints, off:int) -> int =
  let c0 = (b(s, off + 0) == 65) ? 1 : 0 in
  let c1 = (b(s, off + 1) == 85) ? 1 : 0 in
  let c2 = (b(s, off + 2) == 68) ? 1 : 0 in
  let c3 = (b(s, off + 3) == 73) ? 1 : 0 in
  let c4 = (b(s, off + 4) == 79) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4;

// Split buffer into up to 16 trimmed lines (strips trailing \r and spaces)
fn split_step(s:ints, i:int, dummy:int) -> ints =
  let blen = r(s, 7898) in
  let bi = b(s, i) in
  let ch = (i < blen) ? bi : 10 in
  let is_nl = (i == blen || ch == 10) ? 1 : 0 in
  let is_sp = (ch == 32 || ch == 13 || ch == 9) ? 1 : 0 in
  let in_ln = r(s, 7902) in
  let cs = r(s, 7901) in
  let lc = r(s, 7900) in
  let start_ln = (i < blen && is_nl == 0 && is_sp == 0 && in_ln == 0) ? 1 : 0 in
  let end_ln = (is_nl == 1 && in_ln == 1) ? 1 : 0 in
  let write_ok = (end_ln == 1 && lc < 16) ? 1 : 0 in
  let raw_len = i - cs in
  let raw_last = (raw_len > 0) ? (cs + raw_len - 1) : 0 in
  let rc1 = b(s, raw_last) in
  let strip1 = (raw_len > 0 && rc1 == 13) ? 1 : 0 in
  let l1 = raw_len - strip1 in
  let l1_last = (l1 > 0) ? (cs + l1 - 1) : 0 in
  let rc2 = b(s, l1_last) in
  let strip2 = (l1 > 0 && rc2 == 32) ? 1 : 0 in
  let l2 = l1 - strip2 in
  let slot = (write_ok == 1) ? lc : 15 in
  let old_st = r(s, 2048 + slot) in
  let old_ln = r(s, 2064 + slot) in
  let s1 = w(s, 2048 + slot, (write_ok == 1) ? cs : old_st) in
  let s2 = w(s1, 2064 + slot, (write_ok == 1) ? l2 : old_ln) in
  let next_cs = (start_ln == 1) ? i : cs in
  let next_in = (start_ln == 1) ? 1 : ((end_ln == 1) ? 0 : in_ln) in
  let next_lc = (write_ok == 1) ? (lc + 1) : lc in
  let s3 = w(s2, 7901, next_cs) in
  let s4 = w(s3, 7902, next_in) in
  w(s4, 7900, next_lc);

// Flat scan of quoted filename bytes (printable ASCII, non-empty, no /, \, ..)
fn quote_step(s:ints, i:int, dummy:int) -> ints =
  let blen = r(s, 7898) in
  let active = (i < blen) ? 1 : 0 in
  let bi = b(s, i) in
  let ch = (active == 1) ? bi : 0 in
  let qs = r(s, 7907) in
  let ql = r(s, 7908) in
  let qp = r(s, 7909) in
  let qe = r(s, 7912) in
  let is_q = (active == 1 && ch == 34) ? 1 : 0 in
  let open_q = (qs == 0 && is_q == 1) ? 1 : 0 in
  let close_q = (qs == 1 && is_q == 1) ? 1 : 0 in
  let inside = (active == 1 && qs == 1 && is_q == 0) ? 1 : 0 in
  let bad_empty = (close_q == 1 && ql == 0) ? 3 : 0 in
  let bad_ch = (inside == 1 && (ch < 32 || ch > 126)) ? 3 : 0 in
  let bad_sl = (inside == 1 && (ch == 47 || ch == 92)) ? 3 : 0 in
  let bad_dd = (inside == 1 && ch == 46 && qp == 46) ? 3 : 0 in
  let se = (bad_empty != 0) ? bad_empty : ((bad_ch != 0) ? bad_ch : ((bad_sl != 0) ? bad_sl : bad_dd)) in
  let next_qe = (qe != 0) ? qe : se in
  let next_qs = (open_q == 1) ? 1 : ((close_q == 1) ? 0 : qs) in
  let next_ql = (open_q == 1) ? 0 : ((inside == 1) ? (ql + 1) : ql) in
  let next_qp = (inside == 1) ? ch : 0 in
  let s1 = w(s, 7907, next_qs) in
  let s2 = w(s1, 7908, next_ql) in
  let s3 = w(s2, 7909, next_qp) in
  w(s3, 7912, next_qe);

fn fcq_a(s:ints, st:int, en:int) -> int =
  let q0 = -1 in
  let c0 = b(s, st + 0) in
  let h0 = (q0 < 0 && st + 0 < en && c0 == 34) ? 1 : 0 in
  let q1 = (h0 == 1) ? (st + 0) : q0 in
  let c1 = b(s, st + 1) in
  let h1 = (q1 < 0 && st + 1 < en && c1 == 34) ? 1 : 0 in
  let q2 = (h1 == 1) ? (st + 1) : q1 in
  let c2 = b(s, st + 2) in
  let h2 = (q2 < 0 && st + 2 < en && c2 == 34) ? 1 : 0 in
  let q3 = (h2 == 1) ? (st + 2) : q2 in
  let c3 = b(s, st + 3) in
  let h3 = (q3 < 0 && st + 3 < en && c3 == 34) ? 1 : 0 in
  let q4 = (h3 == 1) ? (st + 3) : q3 in
  let c4 = b(s, st + 4) in
  let h4 = (q4 < 0 && st + 4 < en && c4 == 34) ? 1 : 0 in
  let q5 = (h4 == 1) ? (st + 4) : q4 in
  let c5 = b(s, st + 5) in
  let h5 = (q5 < 0 && st + 5 < en && c5 == 34) ? 1 : 0 in
  let q6 = (h5 == 1) ? (st + 5) : q5 in
  let c6 = b(s, st + 6) in
  let h6 = (q6 < 0 && st + 6 < en && c6 == 34) ? 1 : 0 in
  let q7 = (h6 == 1) ? (st + 6) : q6 in
  let c7 = b(s, st + 7) in
  let h7 = (q7 < 0 && st + 7 < en && c7 == 34) ? 1 : 0 in
  let q8 = (h7 == 1) ? (st + 7) : q7 in
  q8;

fn fcq_b(s:ints, st:int, en:int) -> int =
  let q0 = -1 in
  let c0 = b(s, st + 8) in
  let h0 = (q0 < 0 && st + 8 < en && c0 == 34) ? 1 : 0 in
  let q1 = (h0 == 1) ? (st + 8) : q0 in
  let c1 = b(s, st + 9) in
  let h1 = (q1 < 0 && st + 9 < en && c1 == 34) ? 1 : 0 in
  let q2 = (h1 == 1) ? (st + 9) : q1 in
  let c2 = b(s, st + 10) in
  let h2 = (q2 < 0 && st + 10 < en && c2 == 34) ? 1 : 0 in
  let q3 = (h2 == 1) ? (st + 10) : q2 in
  let c3 = b(s, st + 11) in
  let h3 = (q3 < 0 && st + 11 < en && c3 == 34) ? 1 : 0 in
  let q4 = (h3 == 1) ? (st + 11) : q3 in
  let c4 = b(s, st + 12) in
  let h4 = (q4 < 0 && st + 12 < en && c4 == 34) ? 1 : 0 in
  let q5 = (h4 == 1) ? (st + 12) : q4 in
  let c5 = b(s, st + 13) in
  let h5 = (q5 < 0 && st + 13 < en && c5 == 34) ? 1 : 0 in
  let q6 = (h5 == 1) ? (st + 13) : q5 in
  let c6 = b(s, st + 14) in
  let h6 = (q6 < 0 && st + 14 < en && c6 == 34) ? 1 : 0 in
  let q7 = (h6 == 1) ? (st + 14) : q6 in
  let c7 = b(s, st + 15) in
  let h7 = (q7 < 0 && st + 15 < en && c7 == 34) ? 1 : 0 in
  let q8 = (h7 == 1) ? (st + 15) : q7 in
  q8;

fn fcq_c(s:ints, st:int, en:int) -> int =
  let q0 = -1 in
  let c0 = b(s, st + 16) in
  let h0 = (q0 < 0 && st + 16 < en && c0 == 34) ? 1 : 0 in
  let q1 = (h0 == 1) ? (st + 16) : q0 in
  let c1 = b(s, st + 17) in
  let h1 = (q1 < 0 && st + 17 < en && c1 == 34) ? 1 : 0 in
  let q2 = (h1 == 1) ? (st + 17) : q1 in
  let c2 = b(s, st + 18) in
  let h2 = (q2 < 0 && st + 18 < en && c2 == 34) ? 1 : 0 in
  let q3 = (h2 == 1) ? (st + 18) : q2 in
  let c3 = b(s, st + 19) in
  let h3 = (q3 < 0 && st + 19 < en && c3 == 34) ? 1 : 0 in
  let q4 = (h3 == 1) ? (st + 19) : q3 in
  let c4 = b(s, st + 20) in
  let h4 = (q4 < 0 && st + 20 < en && c4 == 34) ? 1 : 0 in
  let q5 = (h4 == 1) ? (st + 20) : q4 in
  let c5 = b(s, st + 21) in
  let h5 = (q5 < 0 && st + 21 < en && c5 == 34) ? 1 : 0 in
  let q6 = (h5 == 1) ? (st + 21) : q5 in
  let c6 = b(s, st + 22) in
  let h6 = (q6 < 0 && st + 22 < en && c6 == 34) ? 1 : 0 in
  let q7 = (h6 == 1) ? (st + 22) : q6 in
  let c7 = b(s, st + 23) in
  let h7 = (q7 < 0 && st + 23 < en && c7 == 34) ? 1 : 0 in
  let q8 = (h7 == 1) ? (st + 23) : q7 in
  q8;

fn find_close_quote(s:ints, st:int, en:int) -> int =
  let a = fcq_a(s, st, en) in
  let b1 = fcq_b(s, st, en) in
  let c = fcq_c(s, st, en) in
  (a >= 0) ? a : ((b1 >= 0) ? b1 : c);

fn parse_file_line(s:ints, st:int, ln:int, act:int) -> ints =
  let en = st + ln in
  let q0 = st + 5 in
  let bq0 = b(s, q0) in
  let no_q0 = (ln < 7 || bq0 != 34) ? 1 : 0 in
  let q1r = find_close_quote(s, q0 + 1, en) in
  let q1 = (no_q0 == 0) ? q1r : -1 in
  let empty_fn = (q1 == q0 + 1) ? 1 : 0 in
  let bad_q1 = (q1 < 0) ? 1 : 0 in
  let sp_pos = (q1 >= 0) ? (q1 + 1) : 0 in
  let sp_ch = b(s, sp_pos) in
  let sp_ok = (q1 >= 0 && q1 + 1 < en && sp_ch == 32) ? 1 : 0 in
  let tpos = (sp_ok == 1) ? (q1 + 2) : en in
  let tlen = en - tpos in
  let wb = is_bin(s, tpos) in
  let ww = is_wave(s, tpos) in
  let ok_bin = (tlen == 6 && wb == 1) ? 1 : 0 in
  let ok_wav = (tlen == 4 && ww == 1) ? 1 : 0 in
  let type_ok = (ok_bin + ok_wav > 0) ? 1 : 0 in
  let qerr = r(s, 7912) in
  let e = (no_q0 == 1) ? 2 : ((bad_q1 == 1) ? 2 : ((empty_fn == 1) ? 3 : ((qerr != 0) ? 3 : ((type_ok == 0) ? 2 : 0)))) in
  let cur_e = r(s, 7899) in
  let old_sf = r(s, 7903) in
  let s1 = w(s, 7899, (act == 0) ? cur_e : ((cur_e != 0) ? cur_e : e)) in
  w(s1, 7903, (act == 1) ? 1 : old_sf);

fn parse_track_line(s:ints, st:int, ln:int, act:int) -> ints =
  let seen_f = r(s, 7903) in
  let last_t = r(s, 7905) in
  let tnum_r = rd_2d(s, st + 6) in
  let tnum = (ln >= 9) ? tnum_r : -1 in
  let sp2_ch = b(s, st + 8) in
  let sp2 = (ln >= 9 && sp2_ch == 32) ? 1 : 0 in
  let mpos = st + 9 in
  let mlen = ln - 9 in
  let fm1 = is_m1_2048(s, mpos) in
  let fm2 = is_m1_2352(s, mpos) in
  let fm3 = is_m2_2352(s, mpos) in
  let fm4 = is_audio(s, mpos) in
  let ok1 = (mlen == 10 && fm1 == 1) ? 1 : 0 in
  let ok2 = (mlen == 10 && fm2 == 1) ? 1 : 0 in
  let ok3 = (mlen == 10 && fm3 == 1) ? 1 : 0 in
  let ok4 = (mlen == 5 && fm4 == 1) ? 1 : 0 in
  let mode_ok = (ok1 + ok2 + ok3 + ok4 > 0) ? 1 : 0 in
  let e = (seen_f == 0) ? 4 : ((tnum < 1 || tnum > 99 || sp2 == 0) ? 4 : ((tnum <= last_t) ? 5 : ((mode_ok == 0) ? 6 : 0))) in
  let cur_e = r(s, 7899) in
  let old_st = r(s, 7904) in
  let old_msf = r(s, 7906) in
  let s1 = w(s, 7899, (act == 0) ? cur_e : ((cur_e != 0) ? cur_e : e)) in
  let s2 = w(s1, 7904, (act == 1) ? 1 : old_st) in
  let s3 = w(s2, 7905, (act == 1 && e == 0) ? tnum : last_t) in
  w(s3, 7906, (act == 1) ? -1 : old_msf);

fn parse_index_line(s:ints, st:int, ln:int, act:int) -> ints =
  let seen_t = r(s, 7904) in
  let last_msf = r(s, 7906) in
  let inum_r = rd_2d(s, st + 6) in
  let inum = (ln >= 17) ? inum_r : -1 in
  let sp2_ch = b(s, st + 8) in
  let c1_ch = b(s, st + 11) in
  let c2_ch = b(s, st + 14) in
  let sp2 = (ln >= 17 && sp2_ch == 32) ? 1 : 0 in
  let c1 = (ln >= 17 && c1_ch == 58) ? 1 : 0 in
  let c2 = (ln >= 17 && c2_ch == 58) ? 1 : 0 in
  let mm_r = rd_2d(s, st + 9) in
  let ss_r = rd_2d(s, st + 12) in
  let ff_r = rd_2d(s, st + 15) in
  let mm = (ln >= 17) ? mm_r : -1 in
  let ss = (ln >= 17) ? ss_r : -1 in
  let ff = (ln >= 17) ? ff_r : -1 in
  let exact_len = (ln == 17) ? 1 : 0 in
  let msf_ok = (exact_len == 1 && c1 == 1 && c2 == 1 && mm >= 0 && mm <= 99 && ss >= 0 && ss <= 59 && ff >= 0 && ff <= 74) ? 1 : 0 in
  let msf = (msf_ok == 1) ? (mm * 4500 + ss * 75 + ff) : -1 in
  let dec = (msf_ok == 1 && last_msf >= 0 && msf < last_msf) ? 1 : 0 in
  let e = (seen_t == 0) ? 7 : ((inum < 0 || inum > 99 || sp2 == 0) ? 7 : ((msf_ok == 0) ? 8 : ((dec == 1) ? 9 : 0))) in
  let cur_e = r(s, 7899) in
  let s1 = w(s, 7899, (act == 0) ? cur_e : ((cur_e != 0) ? cur_e : e)) in
  w(s1, 7906, (act == 1 && e == 0) ? msf : last_msf);

fn line_step(s:ints, i:int, dummy:int) -> ints =
  let lc = r(s, 7900) in
  let active = (i < lc) ? 1 : 0 in
  let st_r = r(s, 2048 + i) in
  let ln_r = r(s, 2064 + i) in
  let st = (active == 1) ? st_r : 0 in
  let ln = (active == 1) ? ln_r : 0 in
  let kf = is_file_kw(s, st) in
  let kt = is_track_kw(s, st) in
  let kx = is_index_kw(s, st) in
  let f = (active == 1 && ln >= 5 && kf == 1) ? 1 : 0 in
  let t = (active == 1 && ln >= 6 && kt == 1) ? 1 : 0 in
  let x = (active == 1 && ln >= 6 && kx == 1) ? 1 : 0 in
  let unk = (active == 1 && f == 0 && t == 0 && x == 0) ? 10 : 0 in
  let ce0 = r(s, 7899) in
  let s1 = w(s, 7899, (ce0 != 0) ? ce0 : unk) in
  let s2 = parse_file_line(s1, st, ln, f) in
  let s3 = parse_track_line(s2, st, ln, t) in
  parse_index_line(s3, st, ln, x);

fn validate_cue(s:ints) -> ints =
  let blen = r(s, 7914) in
  let s0 = w(s, 7898, blen) in
  let s1 = w(s0, 7899, 0) in
  let s2 = w(s1, 7900, 0) in
  let s3 = w(s2, 7901, 0) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  let s7 = w(s6, 7905, 0) in
  let s8 = w(s7, 7906, -1) in
  let s9 = w(s8, 7907, 0) in
  let s10 = w(s9, 7908, 0) in
  let s11 = w(s10, 7909, 0) in
  let s12 = w(s11, 7912, 0) in
  let s13 = iterate(split_step, 160, s12, 0) in
  let s14 = iterate(quote_step, 160, s13, 0) in
  let s15 = iterate(line_step, 16, s14, 0) in
  let lc = r(s15, 7900) in
  let sf = r(s15, 7903) in
  let ce = r(s15, 7899) in
  let empty = (blen == 0 || lc == 0 || sf == 0) ? 1 : 0 in
  w(s15, 7899, (ce != 0) ? ce : empty);

fn rec(s:ints, idx:int, expect_err:int) -> ints =
  let got = r(s, 7899) in
  let ok = (got == expect_err) ? 1 : 0 in
  let p = r(s, 7911) in
  let d = r(s, 7910) in
  let s1 = w(s, 4000 + idx, ok) in
  let s2 = w(s1, 7911, p + ok) in
  w(s2, 7910, (d * 31 + got + idx + 13) & 65535);


fn cue_01(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 77) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 69) in
  let s36 = push_b(s35, 49) in
  let s37 = push_b(s36, 47) in
  let s38 = push_b(s37, 50) in
  let s39 = push_b(s38, 48) in
  let s40 = push_b(s39, 52) in
  let s41 = push_b(s40, 56) in
  let s42 = push_b(s41, 10) in
  let s43 = push_b(s42, 73) in
  let s44 = push_b(s43, 78) in
  let s45 = push_b(s44, 68) in
  let s46 = push_b(s45, 69) in
  let s47 = push_b(s46, 88) in
  let s48 = push_b(s47, 32) in
  let s49 = push_b(s48, 48) in
  let s50 = push_b(s49, 49) in
  let s51 = push_b(s50, 32) in
  let s52 = push_b(s51, 48) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 58) in
  let s55 = push_b(s54, 48) in
  let s56 = push_b(s55, 48) in
  let s57 = push_b(s56, 58) in
  let s58 = push_b(s57, 48) in
  let s59 = push_b(s58, 48) in
  let s60 = push_b(s59, 10) in
  s60;
fn t01(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_01(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 0, 0);

fn cue_02(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 116) in
  let s7 = push_b(s6, 114) in
  let s8 = push_b(s7, 107) in
  let s9 = push_b(s8, 48) in
  let s10 = push_b(s9, 49) in
  let s11 = push_b(s10, 46) in
  let s12 = push_b(s11, 119) in
  let s13 = push_b(s12, 97) in
  let s14 = push_b(s13, 118) in
  let s15 = push_b(s14, 34) in
  let s16 = push_b(s15, 32) in
  let s17 = push_b(s16, 87) in
  let s18 = push_b(s17, 65) in
  let s19 = push_b(s18, 86) in
  let s20 = push_b(s19, 69) in
  let s21 = push_b(s20, 10) in
  let s22 = push_b(s21, 84) in
  let s23 = push_b(s22, 82) in
  let s24 = push_b(s23, 65) in
  let s25 = push_b(s24, 67) in
  let s26 = push_b(s25, 75) in
  let s27 = push_b(s26, 32) in
  let s28 = push_b(s27, 48) in
  let s29 = push_b(s28, 49) in
  let s30 = push_b(s29, 32) in
  let s31 = push_b(s30, 65) in
  let s32 = push_b(s31, 85) in
  let s33 = push_b(s32, 68) in
  let s34 = push_b(s33, 73) in
  let s35 = push_b(s34, 79) in
  let s36 = push_b(s35, 10) in
  let s37 = push_b(s36, 73) in
  let s38 = push_b(s37, 78) in
  let s39 = push_b(s38, 68) in
  let s40 = push_b(s39, 69) in
  let s41 = push_b(s40, 88) in
  let s42 = push_b(s41, 32) in
  let s43 = push_b(s42, 48) in
  let s44 = push_b(s43, 49) in
  let s45 = push_b(s44, 32) in
  let s46 = push_b(s45, 48) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 58) in
  let s49 = push_b(s48, 48) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 58) in
  let s52 = push_b(s51, 48) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 10) in
  s54;
fn t02(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_02(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 1, 0);

fn cue_03(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 77) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 69) in
  let s36 = push_b(s35, 49) in
  let s37 = push_b(s36, 47) in
  let s38 = push_b(s37, 50) in
  let s39 = push_b(s38, 51) in
  let s40 = push_b(s39, 53) in
  let s41 = push_b(s40, 50) in
  let s42 = push_b(s41, 10) in
  let s43 = push_b(s42, 73) in
  let s44 = push_b(s43, 78) in
  let s45 = push_b(s44, 68) in
  let s46 = push_b(s45, 69) in
  let s47 = push_b(s46, 88) in
  let s48 = push_b(s47, 32) in
  let s49 = push_b(s48, 48) in
  let s50 = push_b(s49, 49) in
  let s51 = push_b(s50, 32) in
  let s52 = push_b(s51, 48) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 58) in
  let s55 = push_b(s54, 48) in
  let s56 = push_b(s55, 48) in
  let s57 = push_b(s56, 58) in
  let s58 = push_b(s57, 48) in
  let s59 = push_b(s58, 48) in
  let s60 = push_b(s59, 10) in
  s60;
fn t03(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_03(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 2, 0);

fn cue_04(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 77) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 69) in
  let s36 = push_b(s35, 50) in
  let s37 = push_b(s36, 47) in
  let s38 = push_b(s37, 50) in
  let s39 = push_b(s38, 51) in
  let s40 = push_b(s39, 53) in
  let s41 = push_b(s40, 50) in
  let s42 = push_b(s41, 10) in
  let s43 = push_b(s42, 73) in
  let s44 = push_b(s43, 78) in
  let s45 = push_b(s44, 68) in
  let s46 = push_b(s45, 69) in
  let s47 = push_b(s46, 88) in
  let s48 = push_b(s47, 32) in
  let s49 = push_b(s48, 48) in
  let s50 = push_b(s49, 49) in
  let s51 = push_b(s50, 32) in
  let s52 = push_b(s51, 48) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 58) in
  let s55 = push_b(s54, 48) in
  let s56 = push_b(s55, 48) in
  let s57 = push_b(s56, 58) in
  let s58 = push_b(s57, 48) in
  let s59 = push_b(s58, 48) in
  let s60 = push_b(s59, 10) in
  s60;
fn t04(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_04(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 3, 0);

fn cue_05(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 65) in
  let s33 = push_b(s32, 85) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 79) in
  let s37 = push_b(s36, 10) in
  let s38 = push_b(s37, 73) in
  let s39 = push_b(s38, 78) in
  let s40 = push_b(s39, 68) in
  let s41 = push_b(s40, 69) in
  let s42 = push_b(s41, 88) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 32) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 58) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 48) in
  let s55 = push_b(s54, 10) in
  let s56 = push_b(s55, 73) in
  let s57 = push_b(s56, 78) in
  let s58 = push_b(s57, 68) in
  let s59 = push_b(s58, 69) in
  let s60 = push_b(s59, 88) in
  let s61 = push_b(s60, 32) in
  let s62 = push_b(s61, 48) in
  let s63 = push_b(s62, 49) in
  let s64 = push_b(s63, 32) in
  let s65 = push_b(s64, 48) in
  let s66 = push_b(s65, 48) in
  let s67 = push_b(s66, 58) in
  let s68 = push_b(s67, 48) in
  let s69 = push_b(s68, 50) in
  let s70 = push_b(s69, 58) in
  let s71 = push_b(s70, 48) in
  let s72 = push_b(s71, 48) in
  let s73 = push_b(s72, 10) in
  s73;
fn t05(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_05(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 4, 0);

fn cue_06(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 65) in
  let s33 = push_b(s32, 85) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 79) in
  let s37 = push_b(s36, 10) in
  let s38 = push_b(s37, 73) in
  let s39 = push_b(s38, 78) in
  let s40 = push_b(s39, 68) in
  let s41 = push_b(s40, 69) in
  let s42 = push_b(s41, 88) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 32) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 50) in
  let s52 = push_b(s51, 58) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 48) in
  let s55 = push_b(s54, 10) in
  let s56 = push_b(s55, 73) in
  let s57 = push_b(s56, 78) in
  let s58 = push_b(s57, 68) in
  let s59 = push_b(s58, 69) in
  let s60 = push_b(s59, 88) in
  let s61 = push_b(s60, 32) in
  let s62 = push_b(s61, 48) in
  let s63 = push_b(s62, 49) in
  let s64 = push_b(s63, 32) in
  let s65 = push_b(s64, 48) in
  let s66 = push_b(s65, 48) in
  let s67 = push_b(s66, 58) in
  let s68 = push_b(s67, 48) in
  let s69 = push_b(s68, 50) in
  let s70 = push_b(s69, 58) in
  let s71 = push_b(s70, 48) in
  let s72 = push_b(s71, 48) in
  let s73 = push_b(s72, 10) in
  s73;
fn t06(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_06(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 5, 0);

fn cue_07(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 65) in
  let s33 = push_b(s32, 85) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 79) in
  let s37 = push_b(s36, 10) in
  let s38 = push_b(s37, 73) in
  let s39 = push_b(s38, 78) in
  let s40 = push_b(s39, 68) in
  let s41 = push_b(s40, 69) in
  let s42 = push_b(s41, 88) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 49) in
  let s46 = push_b(s45, 32) in
  let s47 = push_b(s46, 57) in
  let s48 = push_b(s47, 57) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 53) in
  let s51 = push_b(s50, 57) in
  let s52 = push_b(s51, 58) in
  let s53 = push_b(s52, 55) in
  let s54 = push_b(s53, 52) in
  let s55 = push_b(s54, 10) in
  s55;
fn t07(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_07(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 6, 0);

fn cue_08(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 65) in
  let s33 = push_b(s32, 85) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 79) in
  let s37 = push_b(s36, 10) in
  let s38 = push_b(s37, 73) in
  let s39 = push_b(s38, 78) in
  let s40 = push_b(s39, 68) in
  let s41 = push_b(s40, 69) in
  let s42 = push_b(s41, 88) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 49) in
  let s46 = push_b(s45, 32) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 58) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 48) in
  let s55 = push_b(s54, 10) in
  let s56 = push_b(s55, 84) in
  let s57 = push_b(s56, 82) in
  let s58 = push_b(s57, 65) in
  let s59 = push_b(s58, 67) in
  let s60 = push_b(s59, 75) in
  let s61 = push_b(s60, 32) in
  let s62 = push_b(s61, 48) in
  let s63 = push_b(s62, 50) in
  let s64 = push_b(s63, 32) in
  let s65 = push_b(s64, 77) in
  let s66 = push_b(s65, 79) in
  let s67 = push_b(s66, 68) in
  let s68 = push_b(s67, 69) in
  let s69 = push_b(s68, 49) in
  let s70 = push_b(s69, 47) in
  let s71 = push_b(s70, 50) in
  let s72 = push_b(s71, 51) in
  let s73 = push_b(s72, 53) in
  let s74 = push_b(s73, 50) in
  let s75 = push_b(s74, 10) in
  let s76 = push_b(s75, 73) in
  let s77 = push_b(s76, 78) in
  let s78 = push_b(s77, 68) in
  let s79 = push_b(s78, 69) in
  let s80 = push_b(s79, 88) in
  let s81 = push_b(s80, 32) in
  let s82 = push_b(s81, 48) in
  let s83 = push_b(s82, 49) in
  let s84 = push_b(s83, 32) in
  let s85 = push_b(s84, 48) in
  let s86 = push_b(s85, 48) in
  let s87 = push_b(s86, 58) in
  let s88 = push_b(s87, 48) in
  let s89 = push_b(s88, 53) in
  let s90 = push_b(s89, 58) in
  let s91 = push_b(s90, 48) in
  let s92 = push_b(s91, 48) in
  let s93 = push_b(s92, 10) in
  s93;
fn t08(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_08(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 7, 0);

fn cue_09(s:ints) -> ints =
  let s0 = push_b(s, 32) in
  let s1 = push_b(s0, 32) in
  let s2 = push_b(s1, 70) in
  let s3 = push_b(s2, 73) in
  let s4 = push_b(s3, 76) in
  let s5 = push_b(s4, 69) in
  let s6 = push_b(s5, 32) in
  let s7 = push_b(s6, 34) in
  let s8 = push_b(s7, 103) in
  let s9 = push_b(s8, 97) in
  let s10 = push_b(s9, 109) in
  let s11 = push_b(s10, 101) in
  let s12 = push_b(s11, 46) in
  let s13 = push_b(s12, 98) in
  let s14 = push_b(s13, 105) in
  let s15 = push_b(s14, 110) in
  let s16 = push_b(s15, 34) in
  let s17 = push_b(s16, 32) in
  let s18 = push_b(s17, 66) in
  let s19 = push_b(s18, 73) in
  let s20 = push_b(s19, 78) in
  let s21 = push_b(s20, 65) in
  let s22 = push_b(s21, 82) in
  let s23 = push_b(s22, 89) in
  let s24 = push_b(s23, 13) in
  let s25 = push_b(s24, 10) in
  let s26 = push_b(s25, 32) in
  let s27 = push_b(s26, 32) in
  let s28 = push_b(s27, 84) in
  let s29 = push_b(s28, 82) in
  let s30 = push_b(s29, 65) in
  let s31 = push_b(s30, 67) in
  let s32 = push_b(s31, 75) in
  let s33 = push_b(s32, 32) in
  let s34 = push_b(s33, 48) in
  let s35 = push_b(s34, 49) in
  let s36 = push_b(s35, 32) in
  let s37 = push_b(s36, 65) in
  let s38 = push_b(s37, 85) in
  let s39 = push_b(s38, 68) in
  let s40 = push_b(s39, 73) in
  let s41 = push_b(s40, 79) in
  let s42 = push_b(s41, 13) in
  let s43 = push_b(s42, 10) in
  let s44 = push_b(s43, 32) in
  let s45 = push_b(s44, 32) in
  let s46 = push_b(s45, 73) in
  let s47 = push_b(s46, 78) in
  let s48 = push_b(s47, 68) in
  let s49 = push_b(s48, 69) in
  let s50 = push_b(s49, 88) in
  let s51 = push_b(s50, 32) in
  let s52 = push_b(s51, 48) in
  let s53 = push_b(s52, 49) in
  let s54 = push_b(s53, 32) in
  let s55 = push_b(s54, 48) in
  let s56 = push_b(s55, 48) in
  let s57 = push_b(s56, 58) in
  let s58 = push_b(s57, 48) in
  let s59 = push_b(s58, 48) in
  let s60 = push_b(s59, 58) in
  let s61 = push_b(s60, 48) in
  let s62 = push_b(s61, 48) in
  let s63 = push_b(s62, 13) in
  let s64 = push_b(s63, 10) in
  s64;
fn t09(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_09(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 8, 0);

fn cue_10(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 57) in
  let s30 = push_b(s29, 57) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 65) in
  let s33 = push_b(s32, 85) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 79) in
  let s37 = push_b(s36, 10) in
  let s38 = push_b(s37, 73) in
  let s39 = push_b(s38, 78) in
  let s40 = push_b(s39, 68) in
  let s41 = push_b(s40, 69) in
  let s42 = push_b(s41, 88) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 49) in
  let s46 = push_b(s45, 32) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 58) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 48) in
  let s55 = push_b(s54, 10) in
  s55;
fn t10(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_10(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 9, 0);

fn cue_11(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 112) in
  let s7 = push_b(s6, 99) in
  let s8 = push_b(s7, 101) in
  let s9 = push_b(s8, 45) in
  let s10 = push_b(s9, 99) in
  let s11 = push_b(s10, 100) in
  let s12 = push_b(s11, 46) in
  let s13 = push_b(s12, 98) in
  let s14 = push_b(s13, 105) in
  let s15 = push_b(s14, 110) in
  let s16 = push_b(s15, 34) in
  let s17 = push_b(s16, 32) in
  let s18 = push_b(s17, 66) in
  let s19 = push_b(s18, 73) in
  let s20 = push_b(s19, 78) in
  let s21 = push_b(s20, 65) in
  let s22 = push_b(s21, 82) in
  let s23 = push_b(s22, 89) in
  let s24 = push_b(s23, 10) in
  let s25 = push_b(s24, 84) in
  let s26 = push_b(s25, 82) in
  let s27 = push_b(s26, 65) in
  let s28 = push_b(s27, 67) in
  let s29 = push_b(s28, 75) in
  let s30 = push_b(s29, 32) in
  let s31 = push_b(s30, 48) in
  let s32 = push_b(s31, 49) in
  let s33 = push_b(s32, 32) in
  let s34 = push_b(s33, 77) in
  let s35 = push_b(s34, 79) in
  let s36 = push_b(s35, 68) in
  let s37 = push_b(s36, 69) in
  let s38 = push_b(s37, 49) in
  let s39 = push_b(s38, 47) in
  let s40 = push_b(s39, 50) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 52) in
  let s43 = push_b(s42, 56) in
  let s44 = push_b(s43, 10) in
  let s45 = push_b(s44, 73) in
  let s46 = push_b(s45, 78) in
  let s47 = push_b(s46, 68) in
  let s48 = push_b(s47, 69) in
  let s49 = push_b(s48, 88) in
  let s50 = push_b(s49, 32) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 49) in
  let s53 = push_b(s52, 32) in
  let s54 = push_b(s53, 48) in
  let s55 = push_b(s54, 48) in
  let s56 = push_b(s55, 58) in
  let s57 = push_b(s56, 48) in
  let s58 = push_b(s57, 48) in
  let s59 = push_b(s58, 58) in
  let s60 = push_b(s59, 48) in
  let s61 = push_b(s60, 48) in
  let s62 = push_b(s61, 10) in
  s62;
fn t11(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_11(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 10, 0);

fn cue_12(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 103) in
  let s7 = push_b(s6, 97) in
  let s8 = push_b(s7, 109) in
  let s9 = push_b(s8, 101) in
  let s10 = push_b(s9, 46) in
  let s11 = push_b(s10, 98) in
  let s12 = push_b(s11, 105) in
  let s13 = push_b(s12, 110) in
  let s14 = push_b(s13, 34) in
  let s15 = push_b(s14, 32) in
  let s16 = push_b(s15, 66) in
  let s17 = push_b(s16, 73) in
  let s18 = push_b(s17, 78) in
  let s19 = push_b(s18, 65) in
  let s20 = push_b(s19, 82) in
  let s21 = push_b(s20, 89) in
  let s22 = push_b(s21, 10) in
  let s23 = push_b(s22, 84) in
  let s24 = push_b(s23, 82) in
  let s25 = push_b(s24, 65) in
  let s26 = push_b(s25, 67) in
  let s27 = push_b(s26, 75) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 49) in
  let s31 = push_b(s30, 32) in
  let s32 = push_b(s31, 65) in
  let s33 = push_b(s32, 85) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 79) in
  let s37 = push_b(s36, 10) in
  let s38 = push_b(s37, 73) in
  let s39 = push_b(s38, 78) in
  let s40 = push_b(s39, 68) in
  let s41 = push_b(s40, 69) in
  let s42 = push_b(s41, 88) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 57) in
  let s45 = push_b(s44, 57) in
  let s46 = push_b(s45, 32) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 49) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 50) in
  let s52 = push_b(s51, 58) in
  let s53 = push_b(s52, 48) in
  let s54 = push_b(s53, 51) in
  let s55 = push_b(s54, 10) in
  s55;
fn t12(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_12(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 11, 0);

fn cue_13(s:ints) -> ints =
  s;
fn t13(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_13(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 12, 1);

fn cue_14(s:ints) -> ints =
  let s0 = push_b(s, 32) in
  let s1 = push_b(s0, 32) in
  let s2 = push_b(s1, 32) in
  let s3 = push_b(s2, 10) in
  let s4 = push_b(s3, 10) in
  s4;
fn t14(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_14(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 13, 1);

fn cue_15(s:ints) -> ints =
  let s0 = push_b(s, 10) in
  s0;
fn t15(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_15(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 14, 1);

fn cue_16(s:ints) -> ints =
  let s0 = push_b(s, 32) in
  s0;
fn t16(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_16(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 15, 1);

fn cue_17(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 77) in
  let s14 = push_b(s13, 80) in
  let s15 = push_b(s14, 51) in
  let s16 = push_b(s15, 10) in
  s16;
fn t17(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_17(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 16, 2);

fn cue_18(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 73) in
  let s14 = push_b(s13, 83) in
  let s15 = push_b(s14, 79) in
  let s16 = push_b(s15, 10) in
  s16;
fn t18(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_18(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 17, 2);

fn cue_19(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 10) in
  s12;
fn t19(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_19(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 18, 2);

fn cue_20(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 97) in
  let s6 = push_b(s5, 46) in
  let s7 = push_b(s6, 98) in
  let s8 = push_b(s7, 105) in
  let s9 = push_b(s8, 110) in
  let s10 = push_b(s9, 32) in
  let s11 = push_b(s10, 66) in
  let s12 = push_b(s11, 73) in
  let s13 = push_b(s12, 78) in
  let s14 = push_b(s13, 65) in
  let s15 = push_b(s14, 82) in
  let s16 = push_b(s15, 89) in
  let s17 = push_b(s16, 10) in
  s17;
fn t20(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_20(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 19, 2);

fn cue_21(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 34) in
  let s7 = push_b(s6, 32) in
  let s8 = push_b(s7, 66) in
  let s9 = push_b(s8, 73) in
  let s10 = push_b(s9, 78) in
  let s11 = push_b(s10, 65) in
  let s12 = push_b(s11, 82) in
  let s13 = push_b(s12, 89) in
  let s14 = push_b(s13, 10) in
  s14;
fn t21(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_21(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 20, 3);

fn cue_22(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 115) in
  let s7 = push_b(s6, 117) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 47) in
  let s10 = push_b(s9, 97) in
  let s11 = push_b(s10, 46) in
  let s12 = push_b(s11, 98) in
  let s13 = push_b(s12, 105) in
  let s14 = push_b(s13, 110) in
  let s15 = push_b(s14, 34) in
  let s16 = push_b(s15, 32) in
  let s17 = push_b(s16, 66) in
  let s18 = push_b(s17, 73) in
  let s19 = push_b(s18, 78) in
  let s20 = push_b(s19, 65) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 89) in
  let s23 = push_b(s22, 10) in
  s23;
fn t22(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_22(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 21, 3);

fn cue_23(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 115) in
  let s7 = push_b(s6, 117) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 92) in
  let s10 = push_b(s9, 97) in
  let s11 = push_b(s10, 46) in
  let s12 = push_b(s11, 98) in
  let s13 = push_b(s12, 105) in
  let s14 = push_b(s13, 110) in
  let s15 = push_b(s14, 34) in
  let s16 = push_b(s15, 32) in
  let s17 = push_b(s16, 66) in
  let s18 = push_b(s17, 73) in
  let s19 = push_b(s18, 78) in
  let s20 = push_b(s19, 65) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 89) in
  let s23 = push_b(s22, 10) in
  s23;
fn t23(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_23(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 22, 3);

fn cue_24(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 46) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 97) in
  let s9 = push_b(s8, 46) in
  let s10 = push_b(s9, 98) in
  let s11 = push_b(s10, 105) in
  let s12 = push_b(s11, 110) in
  let s13 = push_b(s12, 34) in
  let s14 = push_b(s13, 32) in
  let s15 = push_b(s14, 66) in
  let s16 = push_b(s15, 73) in
  let s17 = push_b(s16, 78) in
  let s18 = push_b(s17, 65) in
  let s19 = push_b(s18, 82) in
  let s20 = push_b(s19, 89) in
  let s21 = push_b(s20, 10) in
  s21;
fn t24(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_24(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 23, 3);

fn cue_25(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 7) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 46) in
  let s10 = push_b(s9, 98) in
  let s11 = push_b(s10, 105) in
  let s12 = push_b(s11, 110) in
  let s13 = push_b(s12, 34) in
  let s14 = push_b(s13, 32) in
  let s15 = push_b(s14, 66) in
  let s16 = push_b(s15, 73) in
  let s17 = push_b(s16, 78) in
  let s18 = push_b(s17, 65) in
  let s19 = push_b(s18, 82) in
  let s20 = push_b(s19, 89) in
  let s21 = push_b(s20, 10) in
  s21;
fn t25(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_25(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 24, 3);

fn cue_26(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 128) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 46) in
  let s10 = push_b(s9, 98) in
  let s11 = push_b(s10, 105) in
  let s12 = push_b(s11, 110) in
  let s13 = push_b(s12, 34) in
  let s14 = push_b(s13, 32) in
  let s15 = push_b(s14, 66) in
  let s16 = push_b(s15, 73) in
  let s17 = push_b(s16, 78) in
  let s18 = push_b(s17, 65) in
  let s19 = push_b(s18, 82) in
  let s20 = push_b(s19, 89) in
  let s21 = push_b(s20, 10) in
  s21;
fn t26(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_26(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 25, 3);

fn cue_27(s:ints) -> ints =
  let s0 = push_b(s, 84) in
  let s1 = push_b(s0, 82) in
  let s2 = push_b(s1, 65) in
  let s3 = push_b(s2, 67) in
  let s4 = push_b(s3, 75) in
  let s5 = push_b(s4, 32) in
  let s6 = push_b(s5, 48) in
  let s7 = push_b(s6, 49) in
  let s8 = push_b(s7, 32) in
  let s9 = push_b(s8, 65) in
  let s10 = push_b(s9, 85) in
  let s11 = push_b(s10, 68) in
  let s12 = push_b(s11, 73) in
  let s13 = push_b(s12, 79) in
  let s14 = push_b(s13, 10) in
  s14;
fn t27(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_27(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 26, 4);

fn cue_28(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 48) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  s34;
fn t28(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_28(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 27, 4);

fn cue_29(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 49) in
  let s27 = push_b(s26, 65) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  s34;
fn t29(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_29(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 28, 4);

fn cue_30(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 49) in
  let s27 = push_b(s26, 32) in
  let s28 = push_b(s27, 65) in
  let s29 = push_b(s28, 85) in
  let s30 = push_b(s29, 68) in
  let s31 = push_b(s30, 73) in
  let s32 = push_b(s31, 79) in
  let s33 = push_b(s32, 10) in
  s33;
fn t30(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_30(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 29, 4);

fn cue_31(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 84) in
  let s36 = push_b(s35, 82) in
  let s37 = push_b(s36, 65) in
  let s38 = push_b(s37, 67) in
  let s39 = push_b(s38, 75) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 49) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 65) in
  let s45 = push_b(s44, 85) in
  let s46 = push_b(s45, 68) in
  let s47 = push_b(s46, 73) in
  let s48 = push_b(s47, 79) in
  let s49 = push_b(s48, 10) in
  s49;
fn t31(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_31(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 30, 5);

fn cue_32(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 50) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 84) in
  let s36 = push_b(s35, 82) in
  let s37 = push_b(s36, 65) in
  let s38 = push_b(s37, 67) in
  let s39 = push_b(s38, 75) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 49) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 65) in
  let s45 = push_b(s44, 85) in
  let s46 = push_b(s45, 68) in
  let s47 = push_b(s46, 73) in
  let s48 = push_b(s47, 79) in
  let s49 = push_b(s48, 10) in
  s49;
fn t32(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_32(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 31, 5);

fn cue_33(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 77) in
  let s30 = push_b(s29, 79) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 69) in
  let s33 = push_b(s32, 50) in
  let s34 = push_b(s33, 47) in
  let s35 = push_b(s34, 50) in
  let s36 = push_b(s35, 48) in
  let s37 = push_b(s36, 52) in
  let s38 = push_b(s37, 56) in
  let s39 = push_b(s38, 10) in
  s39;
fn t33(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_33(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 32, 6);

fn cue_34(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 77) in
  let s30 = push_b(s29, 79) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 69) in
  let s33 = push_b(s32, 49) in
  let s34 = push_b(s33, 47) in
  let s35 = push_b(s34, 50) in
  let s36 = push_b(s35, 51) in
  let s37 = push_b(s36, 51) in
  let s38 = push_b(s37, 54) in
  let s39 = push_b(s38, 10) in
  s39;
fn t34(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_34(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 33, 6);

fn cue_35(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 66) in
  let s30 = push_b(s29, 65) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 77) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 68) in
  let s35 = push_b(s34, 69) in
  let s36 = push_b(s35, 10) in
  s36;
fn t35(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_35(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 34, 6);

fn cue_36(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 73) in
  let s21 = push_b(s20, 78) in
  let s22 = push_b(s21, 68) in
  let s23 = push_b(s22, 69) in
  let s24 = push_b(s23, 88) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 48) in
  let s30 = push_b(s29, 48) in
  let s31 = push_b(s30, 58) in
  let s32 = push_b(s31, 48) in
  let s33 = push_b(s32, 48) in
  let s34 = push_b(s33, 58) in
  let s35 = push_b(s34, 48) in
  let s36 = push_b(s35, 48) in
  let s37 = push_b(s36, 10) in
  s37;
fn t36(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_36(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 35, 7);

fn cue_37(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 65) in
  let s42 = push_b(s41, 65) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 58) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 10) in
  s52;
fn t37(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_37(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 36, 7);

fn cue_38(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 49) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 58) in
  let s47 = push_b(s46, 54) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 10) in
  s52;
fn t38(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_38(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 37, 8);

fn cue_39(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 49) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 58) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 55) in
  let s51 = push_b(s50, 53) in
  let s52 = push_b(s51, 10) in
  s52;
fn t39(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_39(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 38, 8);

fn cue_40(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 49) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 45) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 10) in
  s52;
fn t40(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_40(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 39, 8);

fn cue_41(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 49) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 58) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 65) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 10) in
  s52;
fn t41(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_41(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 40, 8);

fn cue_42(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 48) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 58) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 50) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 48) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 10) in
  let s53 = push_b(s52, 73) in
  let s54 = push_b(s53, 78) in
  let s55 = push_b(s54, 68) in
  let s56 = push_b(s55, 69) in
  let s57 = push_b(s56, 88) in
  let s58 = push_b(s57, 32) in
  let s59 = push_b(s58, 48) in
  let s60 = push_b(s59, 49) in
  let s61 = push_b(s60, 32) in
  let s62 = push_b(s61, 48) in
  let s63 = push_b(s62, 48) in
  let s64 = push_b(s63, 58) in
  let s65 = push_b(s64, 48) in
  let s66 = push_b(s65, 49) in
  let s67 = push_b(s66, 58) in
  let s68 = push_b(s67, 55) in
  let s69 = push_b(s68, 52) in
  let s70 = push_b(s69, 10) in
  s70;
fn t42(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_42(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 41, 9);

fn cue_43(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 84) in
  let s21 = push_b(s20, 82) in
  let s22 = push_b(s21, 65) in
  let s23 = push_b(s22, 67) in
  let s24 = push_b(s23, 75) in
  let s25 = push_b(s24, 32) in
  let s26 = push_b(s25, 48) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 32) in
  let s29 = push_b(s28, 65) in
  let s30 = push_b(s29, 85) in
  let s31 = push_b(s30, 68) in
  let s32 = push_b(s31, 73) in
  let s33 = push_b(s32, 79) in
  let s34 = push_b(s33, 10) in
  let s35 = push_b(s34, 73) in
  let s36 = push_b(s35, 78) in
  let s37 = push_b(s36, 68) in
  let s38 = push_b(s37, 69) in
  let s39 = push_b(s38, 88) in
  let s40 = push_b(s39, 32) in
  let s41 = push_b(s40, 48) in
  let s42 = push_b(s41, 48) in
  let s43 = push_b(s42, 32) in
  let s44 = push_b(s43, 48) in
  let s45 = push_b(s44, 48) in
  let s46 = push_b(s45, 58) in
  let s47 = push_b(s46, 48) in
  let s48 = push_b(s47, 48) in
  let s49 = push_b(s48, 58) in
  let s50 = push_b(s49, 49) in
  let s51 = push_b(s50, 48) in
  let s52 = push_b(s51, 10) in
  let s53 = push_b(s52, 73) in
  let s54 = push_b(s53, 78) in
  let s55 = push_b(s54, 68) in
  let s56 = push_b(s55, 69) in
  let s57 = push_b(s56, 88) in
  let s58 = push_b(s57, 32) in
  let s59 = push_b(s58, 48) in
  let s60 = push_b(s59, 49) in
  let s61 = push_b(s60, 32) in
  let s62 = push_b(s61, 48) in
  let s63 = push_b(s62, 48) in
  let s64 = push_b(s63, 58) in
  let s65 = push_b(s64, 48) in
  let s66 = push_b(s65, 48) in
  let s67 = push_b(s66, 58) in
  let s68 = push_b(s67, 48) in
  let s69 = push_b(s68, 57) in
  let s70 = push_b(s69, 10) in
  s70;
fn t43(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_43(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 42, 9);

fn cue_44(s:ints) -> ints =
  let s0 = push_b(s, 70) in
  let s1 = push_b(s0, 73) in
  let s2 = push_b(s1, 76) in
  let s3 = push_b(s2, 69) in
  let s4 = push_b(s3, 32) in
  let s5 = push_b(s4, 34) in
  let s6 = push_b(s5, 97) in
  let s7 = push_b(s6, 46) in
  let s8 = push_b(s7, 98) in
  let s9 = push_b(s8, 105) in
  let s10 = push_b(s9, 110) in
  let s11 = push_b(s10, 34) in
  let s12 = push_b(s11, 32) in
  let s13 = push_b(s12, 66) in
  let s14 = push_b(s13, 73) in
  let s15 = push_b(s14, 78) in
  let s16 = push_b(s15, 65) in
  let s17 = push_b(s16, 82) in
  let s18 = push_b(s17, 89) in
  let s19 = push_b(s18, 10) in
  let s20 = push_b(s19, 70) in
  let s21 = push_b(s20, 79) in
  let s22 = push_b(s21, 79) in
  let s23 = push_b(s22, 66) in
  let s24 = push_b(s23, 65) in
  let s25 = push_b(s24, 82) in
  let s26 = push_b(s25, 32) in
  let s27 = push_b(s26, 49) in
  let s28 = push_b(s27, 50) in
  let s29 = push_b(s28, 51) in
  let s30 = push_b(s29, 10) in
  s30;
fn t44(s:ints) -> ints =
  let s0 = reset_buf(s) in
  let s1 = cue_44(s0) in
  let s2 = validate_cue(s1) in
  rec(s2, 43, 10);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let pass = r(s, 7911) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, 1) in
  let s6 = w(s5, 5, 1) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1129661745);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s1 = w(s0, 7911, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
