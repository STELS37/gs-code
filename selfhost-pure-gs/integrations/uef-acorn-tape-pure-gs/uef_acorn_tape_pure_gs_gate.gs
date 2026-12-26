// GS-CODE-PURE-GS-UEF-ACORN-TAPE-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Acorn BBC Micro /
// Electron .uef (Unified Emulator Format) 12-byte header & chunk stream.
//
// Region layout (8192 ints):
//   0..511    : synthetic .uef byte buffer (1 byte per int)
//   6000..6005: scratch slots (err, pos, chunks, minor_ver, last_cid, last_clen)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_chunks,
//               last_pos, 0x55454630]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn le16(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256);

fn le32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536) + (rb(s, off + 3) * 16777216);

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v / 256) & 255);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

fn w_chunk_hdr(s:ints, off:int, cid:int, clen:int) -> ints =
  let s1 = w_le16(s, off, cid) in
  w_le32(s1, off + 2, clen);

fn is_uef_magic(s:ints) -> int =
  ((rb(s, 0) == 85) && (rb(s, 1) == 69) && (rb(s, 2) == 70) && (rb(s, 3) == 32) &&
   (rb(s, 4) == 70) && (rb(s, 5) == 105) && (rb(s, 6) == 108) && (rb(s, 7) == 101) &&
   (rb(s, 8) == 33) && (rb(s, 9) == 0)) ? 1 : 0;

fn is_allowed_cid(cid:int) -> int =
  ((cid == 0) || (cid == 1) || (cid == 5) ||
   (cid == 256) || (cid == 260) ||
   (cid == 272) || (cid == 274) || (cid == 275) ||
   (cid == 276) || (cid == 278)) ? 1 : 0;

fn chunk_step_active(s:ints, i:int, buf_len:int, pos:int) -> ints =
  let rem = buf_len - pos in
  let cid = (rem >= 6) ? le16(s, pos) : 0 in
  let hi_bad = (rem >= 6) ? le32_hi_bad(s, pos + 2) : 0 in
  let clen = ((rem >= 6) && (hi_bad == 0)) ? le32_pos(s, pos + 2) : 0 in
  let err =
    (rem < 6) ? 4 :
    (is_allowed_cid(cid) == 0) ? 5 :
    (hi_bad != 0) ? 6 :
    (clen > (rem - 6)) ? 7 :
    0 in
  let next_pos = (err == 0) ? (pos + 6 + clen) : pos in
  let next_chunks = (err == 0) ? (i + 1) : i in
  let s1 = ws(s, 6000, err) in
  let s2 = ws(s1, 6001, next_pos) in
  let s3 = ws(s2, 6002, next_chunks) in
  let s4 = ws(s3, 6004, cid) in
  ws(s4, 6005, clen);

fn chunk_step(s:ints, i:int, buf_len:int) -> ints =
  let err = rs(s, 6000) in
  let pos = rs(s, 6001) in
  ((err != 0) || (pos >= buf_len)) ? s : chunk_step_active(s, i, buf_len, pos);

fn validate_uef_core(s:ints, buf_len:int) -> ints =
  let m_ok = is_uef_magic(s) in
  let min_v = rb(s, 10) in
  let maj_v = rb(s, 11) in
  let h_err =
    (buf_len < 12) ? 1 :
    (m_ok == 0) ? 2 :
    ((min_v > 15) || (maj_v != 0)) ? 3 :
    0 in
  let s1 = ws(s, 6000, h_err) in
  let s2 = ws(s1, 6001, 12) in
  let s3 = ws(s2, 6002, 0) in
  let s4 = ws(s3, 6003, min_v) in
  let s5 = ws(s4, 6004, 0) in
  let s6 = ws(s5, 6005, 0) in
  let s7 = iterate(chunk_step, 16, s6, buf_len) in
  let e_after = rs(s7, 6000) in
  let p_after = rs(s7, 6001) in
  let f_err =
    (e_after != 0) ? e_after :
    (p_after < buf_len) ? 8 :
    (p_after > buf_len) ? 9 :
    0 in
  ws(s7, 6000, f_err);

// Buffer helpers
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);

fn write_uef_hdr(s:ints, min_v:int, maj_v:int) -> ints =
  let s0 = zero_buf(s) in
  let s1 = wb(s0, 0, 85) in
  let s2 = wb(s1, 1, 69) in
  let s3 = wb(s2, 2, 70) in
  let s4 = wb(s3, 3, 32) in
  let s5 = wb(s4, 4, 70) in
  let s6 = wb(s5, 5, 105) in
  let s7 = wb(s6, 6, 108) in
  let s8 = wb(s7, 7, 101) in
  let s9 = wb(s8, 8, 33) in
  let s10 = wb(s9, 9, 0) in
  let s11 = wb(s10, 10, min_v) in
  wb(s11, 11, maj_v);

fn write_n_chunks_step(s:ints, i:int, cid:int) -> ints =
  w_chunk_hdr(s, 12 + (i * 6), cid, 0);

fn build_1chunk(s:ints, cid:int, clen:int) -> ints =
  let s1 = write_uef_hdr(s, 10, 0) in
  w_chunk_hdr(s1, 12, cid, clen);

fn build_2chunks(s:ints, cid1:int, len1:int, cid2:int, len2:int) -> ints =
  let s1 = write_uef_hdr(s, 10, 0) in
  let s2 = w_chunk_hdr(s1, 12, cid1, len1) in
  w_chunk_hdr(s2, 18 + len1, cid2, len2);

fn build_16chunks(s:ints) -> ints =
  let s1 = write_uef_hdr(s, 10, 0) in
  iterate(write_n_chunks_step, 16, s1, 256);

fn build_17chunks(s:ints) -> ints =
  let s1 = build_16chunks(s) in
  w_chunk_hdr(s1, 12 + (16 * 6), 256, 0);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = rs(s, 6000) in
  let ok = (got == exp_err) ? 1 : 0 in
  let s1 = ws(s, 7944 + tid, ok) in
  let prev_tot = rs(s1, 7936) in
  let prev_pass = rs(s1, 7937) in
  let prev_fail = rs(s1, 7938) in
  let prev_ok = rs(s1, 7939) in
  let prev_rej = rs(s1, 7940) in
  let add_ok = ((ok == 1) && (exp_err == 0)) ? 1 : 0 in
  let add_rej = ((ok == 1) && (exp_err != 0)) ? 1 : 0 in
  let s2 = ws(s1, 7936, prev_tot + 1) in
  let s3 = ws(s2, 7937, prev_pass + ok) in
  let s4 = ws(s3, 7938, prev_fail + (1 - ok)) in
  let s5 = ws(s4, 7939, prev_ok + add_ok) in
  ws(s5, 7940, prev_rej + add_rej);

fn run_case(s:ints, tid:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_uef_core(s, buf_len) in
  rec_test(s1, tid, exp_err);

// Positive test helpers
fn t_hdr_only(s:ints, tid:int, min_v:int) -> ints =
  run_case(write_uef_hdr(s, min_v, 0), tid, 12, 0);

fn t_1chunk(s:ints, tid:int, cid:int, clen:int) -> ints =
  run_case(build_1chunk(s, cid, clen), tid, 18 + clen, 0);

fn t_2chunks(s:ints, tid:int, cid1:int, len1:int, cid2:int, len2:int) -> ints =
  run_case(build_2chunks(s, cid1, len1, cid2, len2), tid, 24 + len1 + len2, 0);

// Negative test helpers
fn t_trunc_hdr(s:ints, tid:int, blen:int) -> ints =
  run_case(write_uef_hdr(s, 10, 0), tid, blen, 1);

fn t_bad_magic(s:ints, tid:int, off:int, val:int) -> ints =
  run_case(wb(write_uef_hdr(s, 10, 0), off, val), tid, 12, 2);

fn t_bad_ver(s:ints, tid:int, min_v:int, maj_v:int) -> ints =
  run_case(write_uef_hdr(s, min_v, maj_v), tid, 12, 3);

fn t_trunc_chdr(s:ints, tid:int, extra:int) -> ints =
  run_case(write_uef_hdr(s, 10, 0), tid, 12 + extra, 4);

fn t_bad_cid(s:ints, tid:int, cid:int) -> ints =
  run_case(build_1chunk(s, cid, 0), tid, 18, 5);

fn t_hi_bit(s:ints, tid:int, msb:int) -> ints =
  let s1 = build_1chunk(s, 256, 0) in
  let s2 = wb(s1, 17, msb) in
  run_case(s2, tid, 18, 6);

fn t_oob_len(s:ints, tid:int, clen:int, blen:int) -> ints =
  run_case(build_1chunk(s, 256, clen), tid, blen, 7);

fn run_pos_batch(s:ints) -> ints =
  let s0  = t_hdr_only(s, 0, 0) in
  let s1  = t_hdr_only(s0, 1, 10) in
  let s2  = t_hdr_only(s1, 2, 15) in
  let s3  = t_1chunk(s2, 3, 0, 0) in
  let s4  = t_1chunk(s3, 4, 1, 4) in
  let s5  = t_1chunk(s4, 5, 5, 1) in
  let s6  = t_1chunk(s5, 6, 256, 8) in
  let s7  = t_1chunk(s6, 7, 260, 12) in
  let s8  = t_1chunk(s7, 8, 272, 2) in
  let s9  = t_1chunk(s8, 9, 274, 2) in
  let s10 = t_1chunk(s9, 10, 275, 4) in
  let s11 = t_1chunk(s10, 11, 276, 3) in
  let s12 = t_1chunk(s11, 12, 278, 4) in
  let s13 = t_2chunks(s12, 13, 0, 4, 256, 10) in
  let s14 = t_2chunks(s13, 14, 272, 2, 274, 2) in
  let s15 = t_2chunks(s14, 15, 275, 4, 260, 16) in
  let s16 = t_1chunk(s15, 16, 256, 128) in
  t_1chunk(s16, 17, 260, 0);

fn run_neg_batch1(s:ints) -> ints =
  let s18 = run_case(build_16chunks(s), 18, 12 + (16 * 6), 0) in
  let s19 = t_trunc_hdr(s18, 19, 0) in
  let s20 = t_trunc_hdr(s19, 20, 6) in
  let s21 = t_trunc_hdr(s20, 21, 11) in
  let s22 = t_bad_magic(s21, 22, 0, 88) in
  let s23 = t_bad_magic(s22, 23, 3, 45) in
  let s24 = t_bad_magic(s23, 24, 8, 63) in
  let s25 = t_bad_magic(s24, 25, 9, 32) in
  let s26 = t_bad_ver(s25, 26, 16, 0) in
  let s27 = t_bad_ver(s26, 27, 255, 0) in
  let s28 = t_bad_ver(s27, 28, 10, 1) in
  let s29 = t_bad_ver(s28, 29, 0, 255) in
  t_trunc_chdr(s29, 30, 1);

fn run_neg_batch2(s:ints) -> ints =
  let s31 = t_trunc_chdr(s,   31, 3) in
  let s32 = t_trunc_chdr(s31, 32, 5) in
  let s33 = t_bad_cid(s32, 33, 2) in
  let s34 = t_bad_cid(s33, 34, 255) in
  let s35 = t_bad_cid(s34, 35, 257) in
  let s36 = t_bad_cid(s35, 36, 512) in
  let s37 = t_bad_cid(s36, 37, 65535) in
  let s38 = t_hi_bit(s37, 38, 128) in
  let s39 = t_hi_bit(s38, 39, 255) in
  let s40 = t_oob_len(s39, 40, 1, 18) in
  let s41 = t_oob_len(s40, 41, 10, 27) in
  let s42 = t_oob_len(s41, 42, 500, 100) in
  run_case(build_17chunks(s42), 43, 12 + (17 * 6), 8);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1430603312);

fn finalize_summary(s:ints) -> ints =
  let ch = rs(s, 6002) in
  let p = rs(s, 6001) in
  let s1 = ws(s,  7941, ch) in
  let s2 = ws(s1, 7942, p) in
  ws(s2, 7943, 1430603312);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
