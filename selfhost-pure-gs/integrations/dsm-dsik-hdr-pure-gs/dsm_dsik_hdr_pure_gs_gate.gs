// DSIK Digital Sound Module (.dsm RIFF container) parser & security verifier (Pure-GS zero-libc)
// Verifies "RIFF" + LE32 size + "DSMF", printable ASCII 4CC chunk walk (cap <= 16),
// even-byte padding, unique mandatory "SONG" (192 bytes) with field bounds,
// optional "INST"/"PATT" chunks, anti-overflow/anti-bomb guards.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn inc_slot(s:ints, slot:int) -> ints =
  let v = r(s, slot) in
  w(s, slot, v + 1);

fn rd_u8(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn rd_le16(s:ints, off:int) -> int =
  rd_u8(s, off) + (rd_u8(s, off + 1) * 256);

fn rd_le32_safe(s:ints, off:int) -> int =
  ((rd_u8(s, off + 3) & 128) != 0) ? -1 :
  rd_u8(s, off) + (rd_u8(s, off + 1) * 256) + (rd_u8(s, off + 2) * 65536) + (rd_u8(s, off + 3) * 16777216);

fn is_fourcc(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (rd_u8(s, off) == c0 && rd_u8(s, off + 1) == c1 && rd_u8(s, off + 2) == c2 && rd_u8(s, off + 3) == c3) ? 1 : 0;

fn is_printable(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn is_printable4(s:ints, off:int) -> int =
  (is_printable(rd_u8(s, off)) == 1 && is_printable(rd_u8(s, off + 1)) == 1 &&
   is_printable(rd_u8(s, off + 2)) == 1 && is_printable(rd_u8(s, off + 3)) == 1) ? 1 : 0;

fn is_riff(s:ints, off:int) -> int = is_fourcc(s, off, 82, 73, 70, 70);
fn is_dsmf(s:ints, off:int) -> int = is_fourcc(s, off, 68, 83, 77, 70);
fn is_song(s:ints, off:int) -> int = is_fourcc(s, off, 83, 79, 78, 71);
fn is_inst(s:ints, off:int) -> int = is_fourcc(s, off, 73, 78, 83, 84);
fn is_patt(s:ints, off:int) -> int = is_fourcc(s, off, 80, 65, 84, 84);

fn wr4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, c1) in
  let s3 = wr_u8(s2, off + 2, c2) in
  wr_u8(s3, off + 3, c3);

fn wr_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn wr_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  let s2 = wr_u8(s1, off + 1, (v >> 8) & 255) in
  let s3 = wr_u8(s2, off + 2, (v >> 16) & 255) in
  wr_u8(s3, off + 3, (v >> 24) & 255);

// State slots (512..527):
//   512: buf_len, 513: pos, 514: end, 515: err, 516: chunk_count
//   517: song_count, 518: inst_count, 519: patt_count
//   520: num_orders, 521: num_samples, 522: num_patterns, 523: num_channels
//   524: global_vol, 525: master_vol, 526: init_speed, 527: init_bpm

fn __l_song_save_b(s:ints, gv:int, mv:int, spd:int, bpm:int) -> ints =
  let s1 = w(s, 524, gv) in
  let s2 = w(s1, 525, mv) in
  let s3 = w(s2, 526, spd) in
  w(s3, 527, bpm);

fn __l_song_save_a(s:ints, no:int, ns:int, np:int, nc:int) -> ints =
  let s1 = w(s, 517, 1) in
  let s2 = w(s1, 520, no) in
  let s3 = w(s2, 521, ns) in
  let s4 = w(s3, 522, np) in
  w(s4, 523, nc);

fn check_song(s:ints, off:int, csz:int) -> ints =
  (r(s, 517) != 0) ? w(s, 515, 20) :
  (csz != 192) ? w(s, 515, 21) :
  let no = rd_le16(s, off + 36) in
  let ns = rd_le16(s, off + 38) in
  let np = rd_le16(s, off + 40) in
  let nc = rd_le16(s, off + 42) in
  let gv = rd_u8(s, off + 44) in
  let mv = rd_u8(s, off + 45) in
  let spd = rd_u8(s, off + 46) in
  let bpm = rd_u8(s, off + 47) in
  (no < 1 || no > 128) ? w(s, 515, 22) :
  (ns < 0 || ns > 64) ? w(s, 515, 23) :
  (np < 0 || np > 64) ? w(s, 515, 24) :
  (nc < 1 || nc > 16) ? w(s, 515, 25) :
  (gv < 0 || gv > 64) ? w(s, 515, 26) :
  (spd < 1 || spd > 31) ? w(s, 515, 27) :
  (bpm < 32 || bpm > 255) ? w(s, 515, 28) :
  __l_song_save_b(__l_song_save_a(s, no, ns, np, nc), gv, mv, spd, bpm);

fn __l_chunk_adv(s:ints, next_pos:int, cc:int) -> ints =
  (r(s, 515) != 0) ? s :
  let s1 = w(s, 513, next_pos) in
  w(s1, 516, cc + 1);

fn __l_chunk_dispatch(s:ints, pos:int, csz:int, pad:int, cc:int) -> ints =
  let sg = is_song(s, pos) in
  let ic = is_inst(s, pos) in
  let pc = is_patt(s, pos) in
  __l_chunk_adv(
    (sg == 1) ? check_song(s, pos + 8, csz) :
    (ic == 1) ? inc_slot(s, 518) :
    (pc == 1) ? inc_slot(s, 519) : s,
    pos + 8 + pad,
    cc
  );

fn chunk_step(s:ints, i:int, unused:int) -> ints =
  let err = r(s, 515) in
  let pos = r(s, 513) in
  let end = r(s, 514) in
  let cc = r(s, 516) in
  (err != 0 || pos >= end) ? s :
  (cc >= 16) ? w(s, 515, 40) :
  (pos + 8 > end) ? w(s, 515, 11) :
  (is_printable4(s, pos) != 1) ? w(s, 515, 12) :
  let csz = rd_le32_safe(s, pos + 4) in
  (csz < 0) ? w(s, 515, 13) :
  let pad = csz + (csz & 1) in
  (pad < csz || pos + 8 + pad > end) ? w(s, 515, 14) :
  __l_chunk_dispatch(s, pos, csz, pad, cc);

fn __l_parse_done(s:ints, buf_len:int) -> ints =
  (r(s, 515) != 0) ? s :
  (r(s, 513) != buf_len) ? w(s, 515, 6) :
  (r(s, 517) != 1) ? w(s, 515, 29) : s;

fn __l_parse_body(s:ints, buf_len:int) -> ints =
  __l_parse_done(iterate(chunk_step, 17, s, 0), buf_len);

fn parse_dsm(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 512, buf_len) in
  let s1 = w(s0, 513, 12) in
  let s2 = w(s1, 514, buf_len) in
  let s3 = w(s2, 515, 0) in
  let s4 = w(s3, 516, 0) in
  let s5 = w(s4, 517, 0) in
  let s6 = w(s5, 518, 0) in
  let s7 = w(s6, 519, 0) in
  (buf_len < 12) ? w(s7, 515, 1) :
  (is_riff(s7, 0) != 1) ? w(s7, 515, 2) :
  let rsz = rd_le32_safe(s7, 4) in
  (rsz < 4) ? w(s7, 515, 3) :
  (8 + rsz != buf_len) ? w(s7, 515, 4) :
  (is_dsmf(s7, 8) != 1) ? w(s7, 515, 5) :
  __l_parse_body(s7, buf_len);

// Test vector builders (<= 6 params per fn)
fn wr_song_hdr(s:ints, off:int) -> ints =
  let s1 = wr4(s, off, 83, 79, 78, 71) in
  wr_le32(s1, off + 4, 192);

fn wr_song_a(s:ints, off:int, no:int, ns:int, np:int, nc:int) -> ints =
  let s1 = wr_le16(s, off + 44, no) in
  let s2 = wr_le16(s1, off + 46, ns) in
  let s3 = wr_le16(s2, off + 48, np) in
  wr_le16(s3, off + 50, nc);

fn wr_song_b(s:ints, off:int, gv:int, mv:int, spd:int, bpm:int) -> ints =
  let s1 = wr_u8(s, off + 52, gv) in
  let s2 = wr_u8(s1, off + 53, mv) in
  let s3 = wr_u8(s2, off + 54, spd) in
  wr_u8(s3, off + 55, bpm);

fn wr_song_def(s:ints, off:int) -> ints =
  let s1 = wr_song_hdr(s, off) in
  let s2 = wr_song_a(s1, off, 16, 4, 2, 8) in
  wr_song_b(s2, off, 64, 128, 6, 125);

fn wr_inst_chunk(s:ints, off:int, sz:int) -> ints =
  let s1 = wr4(s, off, 73, 78, 83, 84) in
  wr_le32(s1, off + 4, sz);

fn wr_patt_chunk(s:ints, off:int, sz:int) -> ints =
  let s1 = wr4(s, off, 80, 65, 84, 84) in
  wr_le32(s1, off + 4, sz);

fn build_valid_dsm(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 260) in
  let s1 = wr4(s0, 0, 82, 73, 70, 70) in
  let s2 = wr_le32(s1, 4, 228) in
  let s3 = wr4(s2, 8, 68, 83, 77, 70) in
  let s4 = wr_song_def(s3, 12) in
  let s5 = wr_inst_chunk(s4, 212, 4) in
  wr_patt_chunk(s5, 224, 4);

fn wr_n_inst_step(s:ints, i:int, base:int) -> ints =
  wr_inst_chunk(s, base + (i * 8), 0);

fn __l_fill_inst(s:ints, n_inst:int) -> ints =
  iterate(wr_n_inst_step, n_inst, s, 212);

fn build_dsm_n_chunks(s:ints, n_inst:int) -> ints =
  let total = 12 + 200 + (n_inst * 8) in
  let s0 = zero_range(s, 1024, total + 16) in
  let s1 = wr4(s0, 0, 82, 73, 70, 70) in
  let s2 = wr_le32(s1, 4, total - 8) in
  let s3 = wr4(s2, 8, 68, 83, 77, 70) in
  let s4 = wr_song_def(s3, 12) in
  __l_fill_inst(s4, n_inst);

fn build_dup_song(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 424) in
  let s1 = wr4(s0, 0, 82, 73, 70, 70) in
  let s2 = wr_le32(s1, 4, 404) in
  let s3 = wr4(s2, 8, 68, 83, 77, 70) in
  let s4 = wr_song_def(s3, 12) in
  wr_song_def(s4, 212);

fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  w(s, 4000 + idx, (ok != 0) ? 1 : 0);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == want) ? 1 : 0);

fn rec_ok_valid(s:ints, idx:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == 3 && r(s, 517) == 1 && r(s, 518) == 1 && r(s, 519) == 1) ? 1 : 0);

fn rec_ok_cc(s:ints, idx:int, cc:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == cc) ? 1 : 0);

fn rec_ok_no_nc(s:ints, idx:int, no:int, nc:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 520) == no && r(s, 523) == nc) ? 1 : 0);

fn rec_ok_gv_spd_bpm(s:ints, idx:int, gv:int, spd:int, bpm:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 524) == gv && r(s, 526) == spd && r(s, 527) == bpm) ? 1 : 0);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_valid(parse_dsm(build_valid_dsm(s), 236), 0) in
  let s1 = rec_ok_no_nc(parse_dsm(build_valid_dsm(s0), 236), 1, 16, 8) in
  let s2 = rec_ok_no_nc(parse_dsm(wr_le16(build_valid_dsm(s1), 56, 1), 236), 2, 1, 8) in
  let s3 = rec_ok_no_nc(parse_dsm(wr_le16(build_valid_dsm(s2), 56, 128), 236), 3, 128, 8) in
  let s4 = rec_ok_no_nc(parse_dsm(wr_le16(build_valid_dsm(s3), 62, 1), 236), 4, 16, 1) in
  let s5 = rec_ok_no_nc(parse_dsm(wr_le16(build_valid_dsm(s4), 62, 16), 236), 5, 16, 16) in
  let s6 = rec_ok_gv_spd_bpm(parse_dsm(wr_u8(build_valid_dsm(s5), 64, 0), 236), 6, 0, 6, 125) in
  let s7 = rec_ok_gv_spd_bpm(parse_dsm(wr_u8(wr_u8(build_valid_dsm(s6), 66, 1), 67, 32), 236), 7, 64, 1, 32) in
  let s8 = rec_ok_gv_spd_bpm(parse_dsm(wr_u8(wr_u8(build_valid_dsm(s7), 66, 31), 67, 255), 236), 8, 64, 31, 255) in
  rec_err(parse_dsm(wr_le16(wr_le16(build_valid_dsm(s8), 58, 64), 60, 64), 236), 9, 0);

fn run_tests_b(s:ints) -> ints =
  let s10 = rec_err(parse_dsm(wr_le16(wr_le16(build_valid_dsm(s), 58, 0), 60, 0), 236), 10, 0) in
  let s11 = rec_ok_cc(parse_dsm(build_dsm_n_chunks(s10, 15), 12 + 200 + (15 * 8)), 11, 16) in
  let s12 = rec_err(parse_dsm(build_dsm_n_chunks(s11, 16), 12 + 200 + (16 * 8)), 12, 40) in
  let s13 = rec_err(parse_dsm(wr_le32(build_valid_dsm(s12), 228, 3), 236), 13, 0) in
  let s14 = rec_err(parse_dsm(build_valid_dsm(s13), 0), 14, 1) in
  let s15 = rec_err(parse_dsm(build_valid_dsm(s14), 11), 15, 1) in
  let s16 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s15), 0, 88), 236), 16, 2) in
  let s17 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s16), 8, 88), 236), 17, 5) in
  let s18 = rec_err(parse_dsm(wr_le32(build_valid_dsm(s17), 4, 227), 236), 18, 4) in
  rec_err(parse_dsm(wr_le32(build_valid_dsm(s18), 4, 229), 236), 19, 4);

fn run_tests_c(s:ints) -> ints =
  let s20 = rec_err(parse_dsm(build_valid_dsm(s), 237), 20, 4) in
  let s21 = rec_err(parse_dsm(build_valid_dsm(s20), 235), 21, 4) in
  let s22 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s21), 7, 128), 236), 22, 3) in
  let s23 = rec_err(parse_dsm(wr_le32(build_valid_dsm(s22), 4, 3), 236), 23, 3) in
  let s24 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s23), 212, 10), 236), 24, 12) in
  let s25 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s24), 213, 127), 236), 25, 12) in
  let s26 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s25), 231, 128), 236), 26, 13) in
  let s27 = rec_err(parse_dsm(wr_le32(build_valid_dsm(s26), 228, 6), 236), 27, 14) in
  let s28 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s27), 12, 88), 236), 28, 29) in
  rec_err(parse_dsm(build_dup_song(s28), 412), 29, 20);

fn run_tests_d(s:ints) -> ints =
  let s30 = rec_err(parse_dsm(wr_le32(build_valid_dsm(s), 16, 190), 236), 30, 21) in
  let s31 = rec_err(parse_dsm(wr_le16(build_valid_dsm(s30), 56, 0), 236), 31, 22) in
  let s32 = rec_err(parse_dsm(wr_le16(build_valid_dsm(s31), 56, 129), 236), 32, 22) in
  let s33 = rec_err(parse_dsm(wr_le16(build_valid_dsm(s32), 58, 65), 236), 33, 23) in
  let s34 = rec_err(parse_dsm(wr_le16(build_valid_dsm(s33), 60, 65), 236), 34, 24) in
  let s35 = rec_err(parse_dsm(wr_le16(build_valid_dsm(s34), 62, 0), 236), 35, 25) in
  let s36 = rec_err(parse_dsm(wr_le16(build_valid_dsm(s35), 62, 17), 236), 36, 25) in
  let s37 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s36), 64, 65), 236), 37, 26) in
  let s38 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s37), 66, 0), 236), 38, 27) in
  let s39 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s38), 66, 32), 236), 39, 27) in
  let s40 = rec_err(parse_dsm(wr_u8(build_valid_dsm(s39), 67, 31), 236), 40, 28) in
  rec_err(parse_dsm(wr_le32(wr_le32(build_valid_dsm(s40), 4, 224), 228, 0), 232), 41, 0);

fn sum_step(s:ints, i:int, unused:int) -> ints =
  w(s, 7031, r(s, 7031) + r(s, 4000 + i));

fn main(s:ints) -> ints =
  let s1 = zero_range(s, 4000, 64) in
  let s2 = run_tests_a(s1) in
  let s3 = run_tests_b(s2) in
  let s4 = run_tests_c(s3) in
  let s5 = run_tests_d(s4) in
  let s6 = w(s5, 7031, 0) in
  let s7 = iterate(sum_step, 42, s6, 0) in
  let pc = r(s7, 7031) in
  let s8 = w(s7, 0, 1146309958) in
  let s9 = w(s8, 1, pc) in
  let s10 = w(s9, 2, 42) in
  w(s10, 3, (pc == 42) ? 1 : 0);
