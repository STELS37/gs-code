// NES .unf/.unif "UNIF" 32-byte header & tagged chunk stream validator (Pure-GS zero-libc ELF64)
// BL-051: strict linear s:ints, flat iterate, zero bit-31 shifts, no reserved keyword 'record'

fn b_at(s: ints, off: int) -> int = ints_get(s, off, 0);

fn is_cid_char(b: int) -> int =
  ((b >= 65 && b <= 90) || (b >= 48 && b <= 57)) ? 1 : 0;

fn is_u31(s: ints, off: int) -> int =
  (b_at(s, off + 3) < 128) ? 1 : 0;

fn read_u31(s: ints, off: int) -> int =
  b_at(s, off) + b_at(s, off + 1) * 256 + b_at(s, off + 2) * 65536 + b_at(s, off + 3) * 16777216;

fn zero_buf_step(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn res_step(s: ints, idx: int) -> ints =
  let z = (b_at(s, 8 + idx) == 0) ? 1 : 0 in
  ints_set(s, 7904, ints_get(s, 7904, 0) + z);

fn walk_step(s: ints, idx: int) -> ints =
  let pos = ints_get(s, 7900, 0) in
  let err = ints_get(s, 7901, 0) in
  let raw_len = ints_get(s, 7902, 0) in
  let done = (pos == raw_len) ? 1 : 0 in
  let hdr_ok = (pos <= raw_len - 8) ? 1 : 0 in
  let c0 = (hdr_ok == 1) ? is_cid_char(b_at(s, pos)) : 0 in
  let c1 = (hdr_ok == 1) ? is_cid_char(b_at(s, pos + 1)) : 0 in
  let c2 = (hdr_ok == 1) ? is_cid_char(b_at(s, pos + 2)) : 0 in
  let c3 = (hdr_ok == 1) ? is_cid_char(b_at(s, pos + 3)) : 0 in
  let cid_ok = ((c0 + c1 + c2 + c3) == 4) ? 1 : 0 in
  let lu31 = (hdr_ok == 1) ? is_u31(s, pos + 4) : 0 in
  let clen = (lu31 == 1) ? read_u31(s, pos + 4) : 0 in
  let rem = (hdr_ok == 1) ? (raw_len - pos - 8) : 0 in
  let clen_ok = (hdr_ok == 1 && lu31 == 1 && clen <= rem) ? 1 : 0 in
  let step_ok = ((hdr_ok + cid_ok + clen_ok) == 3) ? 1 : 0 in
  let new_pos = (done == 1 || err == 1) ? pos : ((step_ok == 1) ? (pos + 8 + clen) : pos) in
  let new_err = (done == 1) ? err : ((err == 1 || step_ok == 0) ? 1 : 0) in
  let s1 = ints_set(s, 7900, new_pos) in
  ints_set(s1, 7901, new_err);

fn validate_and_store(s0: ints, raw_len: int, tid: int, expect_ok: int) -> ints =
  let s1 = ints_set(s0, 7904, 0) in
  let s2 = iterate(res_step, 24, s1) in
  let s3 = ints_set(s2, 7900, 32) in
  let s4 = ints_set(s3, 7901, 0) in
  let s5 = ints_set(s4, 7902, raw_len) in
  let s6 = iterate(walk_step, 16, s5) in
  let len_ok = (raw_len >= 32) ? 1 : 0 in
  let mag_ok = (b_at(s6, 0) == 85 && b_at(s6, 1) == 78 && b_at(s6, 2) == 73 && b_at(s6, 3) == 70) ? 1 : 0 in
  let v0 = b_at(s6, 4) in
  let ver_ok = (v0 >= 1 && v0 <= 7 && b_at(s6, 5) == 0 && b_at(s6, 6) == 0 && b_at(s6, 7) == 0) ? 1 : 0 in
  let res_ok = (ints_get(s6, 7904, 0) == 24) ? 1 : 0 in
  let pos_end = ints_get(s6, 7900, 0) in
  let err_end = ints_get(s6, 7901, 0) in
  let stream_ok = (err_end == 0 && pos_end == raw_len) ? 1 : 0 in
  let got = ((len_ok + mag_ok + ver_ok + res_ok + stream_ok) == 5) ? 1 : 0 in
  let pass = (got == expect_ok) ? 1 : 0 in
  ints_set(s6, 7944 + tid, pass);

// t0: pos_hdr_only_v1 (expect=1, len=32)
fn run_t0(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 32, 0, 1);

// t1: pos_hdr_only_v2 (expect=1, len=32)
fn run_t1(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 2) in
  validate_and_store(s6, 32, 1, 1);

// t2: pos_hdr_only_v7 (expect=1, len=32)
fn run_t2(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  validate_and_store(s6, 32, 2, 1);

// t3: pos_chunk_mapr (expect=1, len=53)
fn run_t3(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 3) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 13) in
  let s12 = ints_set(s11, 40, 78) in
  let s13 = ints_set(s12, 41, 69) in
  let s14 = ints_set(s13, 42, 83) in
  let s15 = ints_set(s14, 43, 45) in
  let s16 = ints_set(s15, 44, 78) in
  let s17 = ints_set(s16, 45, 82) in
  let s18 = ints_set(s17, 46, 79) in
  let s19 = ints_set(s18, 47, 77) in
  let s20 = ints_set(s19, 48, 45) in
  let s21 = ints_set(s20, 49, 49) in
  let s22 = ints_set(s21, 50, 50) in
  let s23 = ints_set(s22, 51, 56) in
  validate_and_store(s23, 53, 3, 1);

// t4: pos_chunk_name (expect=1, len=45)
fn run_t4(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 4) in
  let s7 = ints_set(s6, 32, 78) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 77) in
  let s10 = ints_set(s9, 35, 69) in
  let s11 = ints_set(s10, 36, 5) in
  let s12 = ints_set(s11, 40, 68) in
  let s13 = ints_set(s12, 41, 69) in
  let s14 = ints_set(s13, 42, 77) in
  let s15 = ints_set(s14, 43, 79) in
  validate_and_store(s15, 45, 4, 1);

// t5: pos_chunk_read (expect=1, len=42)
fn run_t5(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 5) in
  let s7 = ints_set(s6, 32, 82) in
  let s8 = ints_set(s7, 33, 69) in
  let s9 = ints_set(s8, 34, 65) in
  let s10 = ints_set(s9, 35, 68) in
  let s11 = ints_set(s10, 36, 2) in
  let s12 = ints_set(s11, 40, 79) in
  let s13 = ints_set(s12, 41, 75) in
  validate_and_store(s13, 42, 5, 1);

// t6: pos_chunk_prg0_chr0 (expect=1, len=54)
fn run_t6(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  let s7 = ints_set(s6, 32, 80) in
  let s8 = ints_set(s7, 33, 82) in
  let s9 = ints_set(s8, 34, 71) in
  let s10 = ints_set(s9, 35, 48) in
  let s11 = ints_set(s10, 36, 4) in
  let s12 = ints_set(s11, 40, 1) in
  let s13 = ints_set(s12, 41, 2) in
  let s14 = ints_set(s13, 42, 3) in
  let s15 = ints_set(s14, 43, 4) in
  let s16 = ints_set(s15, 44, 67) in
  let s17 = ints_set(s16, 45, 72) in
  let s18 = ints_set(s17, 46, 82) in
  let s19 = ints_set(s18, 47, 48) in
  let s20 = ints_set(s19, 48, 2) in
  let s21 = ints_set(s20, 52, 5) in
  let s22 = ints_set(s21, 53, 6) in
  validate_and_store(s22, 54, 6, 1);

// t7: pos_chunk_mirr_batr (expect=1, len=50)
fn run_t7(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 6) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 73) in
  let s9 = ints_set(s8, 34, 82) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 1) in
  let s13 = ints_set(s12, 41, 66) in
  let s14 = ints_set(s13, 42, 65) in
  let s15 = ints_set(s14, 43, 84) in
  let s16 = ints_set(s15, 44, 82) in
  let s17 = ints_set(s16, 45, 1) in
  let s18 = ints_set(s17, 49, 1) in
  validate_and_store(s18, 50, 7, 1);

// t8: pos_chunk_vror_tvci (expect=1, len=50)
fn run_t8(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  let s7 = ints_set(s6, 32, 86) in
  let s8 = ints_set(s7, 33, 82) in
  let s9 = ints_set(s8, 34, 79) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 1) in
  let s13 = ints_set(s12, 41, 84) in
  let s14 = ints_set(s13, 42, 86) in
  let s15 = ints_set(s14, 43, 67) in
  let s16 = ints_set(s15, 44, 73) in
  let s17 = ints_set(s16, 45, 1) in
  validate_and_store(s17, 50, 8, 1);

// t9: pos_chunk_ctrl_pck0_cck0 (expect=1, len=61)
fn run_t9(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  let s7 = ints_set(s6, 32, 67) in
  let s8 = ints_set(s7, 33, 84) in
  let s9 = ints_set(s8, 34, 82) in
  let s10 = ints_set(s9, 35, 76) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 1) in
  let s13 = ints_set(s12, 41, 80) in
  let s14 = ints_set(s13, 42, 67) in
  let s15 = ints_set(s14, 43, 75) in
  let s16 = ints_set(s15, 44, 48) in
  let s17 = ints_set(s16, 45, 2) in
  let s18 = ints_set(s17, 49, 170) in
  let s19 = ints_set(s18, 50, 187) in
  let s20 = ints_set(s19, 51, 67) in
  let s21 = ints_set(s20, 52, 67) in
  let s22 = ints_set(s21, 53, 75) in
  let s23 = ints_set(s22, 54, 48) in
  let s24 = ints_set(s23, 55, 2) in
  let s25 = ints_set(s24, 59, 204) in
  let s26 = ints_set(s25, 60, 221) in
  validate_and_store(s26, 61, 9, 1);

// t10: pos_chunk_zero_len (expect=1, len=40)
fn run_t10(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 82) in
  let s8 = ints_set(s7, 33, 69) in
  let s9 = ints_set(s8, 34, 65) in
  let s10 = ints_set(s9, 35, 68) in
  validate_and_store(s10, 40, 10, 1);

// t11: pos_chunk_4_digits (expect=1, len=41)
fn run_t11(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  let s7 = ints_set(s6, 32, 48) in
  let s8 = ints_set(s7, 33, 49) in
  let s9 = ints_set(s8, 34, 50) in
  let s10 = ints_set(s9, 35, 51) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 88) in
  validate_and_store(s12, 41, 11, 1);

// t12: pos_chunk_multi_4 (expect=1, len=72)
fn run_t12(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 2) in
  let s12 = ints_set(s11, 40, 65) in
  let s13 = ints_set(s12, 41, 66) in
  let s14 = ints_set(s13, 42, 78) in
  let s15 = ints_set(s14, 43, 65) in
  let s16 = ints_set(s15, 44, 77) in
  let s17 = ints_set(s16, 45, 69) in
  let s18 = ints_set(s17, 46, 2) in
  let s19 = ints_set(s18, 50, 67) in
  let s20 = ints_set(s19, 51, 68) in
  let s21 = ints_set(s20, 52, 80) in
  let s22 = ints_set(s21, 53, 82) in
  let s23 = ints_set(s22, 54, 71) in
  let s24 = ints_set(s23, 55, 48) in
  let s25 = ints_set(s24, 56, 2) in
  let s26 = ints_set(s25, 60, 69) in
  let s27 = ints_set(s26, 61, 70) in
  let s28 = ints_set(s27, 62, 67) in
  let s29 = ints_set(s28, 63, 72) in
  let s30 = ints_set(s29, 64, 82) in
  let s31 = ints_set(s30, 65, 48) in
  let s32 = ints_set(s31, 66, 2) in
  let s33 = ints_set(s32, 70, 71) in
  let s34 = ints_set(s33, 71, 72) in
  validate_and_store(s34, 72, 12, 1);

// t13: pos_chunk_16_exact (expect=1, len=160)
fn run_t13(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 7) in
  let s7 = ints_set(s6, 32, 80) in
  let s8 = ints_set(s7, 33, 82) in
  let s9 = ints_set(s8, 34, 71) in
  let s10 = ints_set(s9, 35, 48) in
  let s11 = ints_set(s10, 40, 80) in
  let s12 = ints_set(s11, 41, 82) in
  let s13 = ints_set(s12, 42, 71) in
  let s14 = ints_set(s13, 43, 48) in
  let s15 = ints_set(s14, 48, 80) in
  let s16 = ints_set(s15, 49, 82) in
  let s17 = ints_set(s16, 50, 71) in
  let s18 = ints_set(s17, 51, 48) in
  let s19 = ints_set(s18, 56, 80) in
  let s20 = ints_set(s19, 57, 82) in
  let s21 = ints_set(s20, 58, 71) in
  let s22 = ints_set(s21, 59, 48) in
  let s23 = ints_set(s22, 64, 80) in
  let s24 = ints_set(s23, 65, 82) in
  let s25 = ints_set(s24, 66, 71) in
  let s26 = ints_set(s25, 67, 48) in
  let s27 = ints_set(s26, 72, 80) in
  let s28 = ints_set(s27, 73, 82) in
  let s29 = ints_set(s28, 74, 71) in
  let s30 = ints_set(s29, 75, 48) in
  let s31 = ints_set(s30, 80, 80) in
  let s32 = ints_set(s31, 81, 82) in
  let s33 = ints_set(s32, 82, 71) in
  let s34 = ints_set(s33, 83, 48) in
  let s35 = ints_set(s34, 88, 80) in
  let s36 = ints_set(s35, 89, 82) in
  let s37 = ints_set(s36, 90, 71) in
  let s38 = ints_set(s37, 91, 48) in
  let s39 = ints_set(s38, 96, 80) in
  let s40 = ints_set(s39, 97, 82) in
  let s41 = ints_set(s40, 98, 71) in
  let s42 = ints_set(s41, 99, 48) in
  let s43 = ints_set(s42, 104, 80) in
  let s44 = ints_set(s43, 105, 82) in
  let s45 = ints_set(s44, 106, 71) in
  let s46 = ints_set(s45, 107, 48) in
  let s47 = ints_set(s46, 112, 80) in
  let s48 = ints_set(s47, 113, 82) in
  let s49 = ints_set(s48, 114, 71) in
  let s50 = ints_set(s49, 115, 48) in
  let s51 = ints_set(s50, 120, 80) in
  let s52 = ints_set(s51, 121, 82) in
  let s53 = ints_set(s52, 122, 71) in
  let s54 = ints_set(s53, 123, 48) in
  let s55 = ints_set(s54, 128, 80) in
  let s56 = ints_set(s55, 129, 82) in
  let s57 = ints_set(s56, 130, 71) in
  let s58 = ints_set(s57, 131, 48) in
  let s59 = ints_set(s58, 136, 80) in
  let s60 = ints_set(s59, 137, 82) in
  let s61 = ints_set(s60, 138, 71) in
  let s62 = ints_set(s61, 139, 48) in
  let s63 = ints_set(s62, 144, 80) in
  let s64 = ints_set(s63, 145, 82) in
  let s65 = ints_set(s64, 146, 71) in
  let s66 = ints_set(s65, 147, 48) in
  let s67 = ints_set(s66, 152, 80) in
  let s68 = ints_set(s67, 153, 82) in
  let s69 = ints_set(s68, 154, 71) in
  let s70 = ints_set(s69, 155, 48) in
  validate_and_store(s70, 160, 13, 1);

// t14: neg_empty (expect=0, len=0)
fn run_t14(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  validate_and_store(s1, 0, 14, 0);

// t15: neg_len_3 (expect=0, len=3)
fn run_t15(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  validate_and_store(s4, 3, 15, 0);

// t16: neg_len_4 (expect=0, len=4)
fn run_t16(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  validate_and_store(s5, 4, 16, 0);

// t17: neg_len_8 (expect=0, len=8)
fn run_t17(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 8, 17, 0);

// t18: neg_len_31 (expect=0, len=31)
fn run_t18(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 31, 18, 0);

// t19: neg_magic_lower (expect=0, len=32)
fn run_t19(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 117) in
  let s3 = ints_set(s2, 1, 110) in
  let s4 = ints_set(s3, 2, 105) in
  let s5 = ints_set(s4, 3, 102) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 32, 19, 0);

// t20: neg_magic_nes (expect=0, len=32)
fn run_t20(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 78) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 83) in
  let s5 = ints_set(s4, 3, 26) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 32, 20, 0);

// t21: neg_magic_zero (expect=0, len=32)
fn run_t21(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 4, 1) in
  validate_and_store(s2, 32, 21, 0);

// t22: neg_magic_unig (expect=0, len=32)
fn run_t22(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 71) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 32, 22, 0);

// t23: neg_ver_0 (expect=0, len=32)
fn run_t23(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  validate_and_store(s5, 32, 23, 0);

// t24: neg_ver_8 (expect=0, len=32)
fn run_t24(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 8) in
  validate_and_store(s6, 32, 24, 0);

// t25: neg_ver_ff (expect=0, len=32)
fn run_t25(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 255) in
  validate_and_store(s6, 32, 25, 0);

// t26: neg_ver_hi (expect=0, len=32)
fn run_t26(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 6, 1) in
  validate_and_store(s7, 32, 26, 0);

// t27: neg_ver_bit31 (expect=0, len=32)
fn run_t27(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 7, 128) in
  validate_and_store(s7, 32, 27, 0);

// t28: neg_res_08 (expect=0, len=32)
fn run_t28(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 8, 1) in
  validate_and_store(s7, 32, 28, 0);

// t29: neg_res_10 (expect=0, len=32)
fn run_t29(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 16, 66) in
  validate_and_store(s7, 32, 29, 0);

// t30: neg_res_1f (expect=0, len=32)
fn run_t30(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 31, 255) in
  validate_and_store(s7, 32, 30, 0);

// t31: neg_cid_lower (expect=0, len=41)
fn run_t31(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 109) in
  let s8 = ints_set(s7, 33, 97) in
  let s9 = ints_set(s8, 34, 112) in
  let s10 = ints_set(s9, 35, 114) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 65) in
  validate_and_store(s12, 41, 31, 0);

// t32: neg_cid_space (expect=0, len=41)
fn run_t32(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 32) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 65) in
  validate_and_store(s12, 41, 32, 0);

// t33: neg_cid_null (expect=0, len=41)
fn run_t33(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 36, 1) in
  let s11 = ints_set(s10, 40, 65) in
  validate_and_store(s11, 41, 33, 0);

// t34: neg_cid_ctrl (expect=0, len=41)
fn run_t34(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 1) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 65) in
  validate_and_store(s12, 41, 34, 0);

// t35: neg_cid_high (expect=0, len=41)
fn run_t35(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 128) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 1) in
  let s12 = ints_set(s11, 40, 65) in
  validate_and_store(s12, 41, 35, 0);

// t36: neg_tail_1 (expect=0, len=33)
fn run_t36(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  validate_and_store(s7, 33, 36, 0);

// t37: neg_tail_4 (expect=0, len=36)
fn run_t37(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  validate_and_store(s10, 36, 37, 0);

// t38: neg_tail_7 (expect=0, len=39)
fn run_t38(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  validate_and_store(s10, 39, 38, 0);

// t39: neg_oob_len_1 (expect=0, len=40)
fn run_t39(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 77) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 80) in
  let s10 = ints_set(s9, 35, 82) in
  let s11 = ints_set(s10, 36, 1) in
  validate_and_store(s11, 40, 39, 0);

// t40: neg_oob_len_100 (expect=0, len=40)
fn run_t40(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 80) in
  let s8 = ints_set(s7, 33, 82) in
  let s9 = ints_set(s8, 34, 71) in
  let s10 = ints_set(s9, 35, 48) in
  let s11 = ints_set(s10, 36, 100) in
  validate_and_store(s11, 40, 40, 0);

// t41: neg_oob_len_bit31 (expect=0, len=40)
fn run_t41(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 80) in
  let s8 = ints_set(s7, 33, 82) in
  let s9 = ints_set(s8, 34, 71) in
  let s10 = ints_set(s9, 35, 48) in
  let s11 = ints_set(s10, 39, 128) in
  validate_and_store(s11, 40, 41, 0);

// t42: neg_oob_trunc_payload (expect=0, len=49)
fn run_t42(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 78) in
  let s8 = ints_set(s7, 33, 65) in
  let s9 = ints_set(s8, 34, 77) in
  let s10 = ints_set(s9, 35, 69) in
  let s11 = ints_set(s10, 36, 10) in
  let s12 = ints_set(s11, 40, 49) in
  let s13 = ints_set(s12, 41, 50) in
  let s14 = ints_set(s13, 42, 51) in
  let s15 = ints_set(s14, 43, 52) in
  let s16 = ints_set(s15, 44, 53) in
  let s17 = ints_set(s16, 45, 54) in
  let s18 = ints_set(s17, 46, 55) in
  let s19 = ints_set(s18, 47, 56) in
  let s20 = ints_set(s19, 48, 57) in
  validate_and_store(s20, 49, 42, 0);

// t43: neg_17_chunks (expect=0, len=168)
fn run_t43(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s0) in
  let s2 = ints_set(s1, 0, 85) in
  let s3 = ints_set(s2, 1, 78) in
  let s4 = ints_set(s3, 2, 73) in
  let s5 = ints_set(s4, 3, 70) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 32, 80) in
  let s8 = ints_set(s7, 33, 82) in
  let s9 = ints_set(s8, 34, 71) in
  let s10 = ints_set(s9, 35, 48) in
  let s11 = ints_set(s10, 40, 80) in
  let s12 = ints_set(s11, 41, 82) in
  let s13 = ints_set(s12, 42, 71) in
  let s14 = ints_set(s13, 43, 48) in
  let s15 = ints_set(s14, 48, 80) in
  let s16 = ints_set(s15, 49, 82) in
  let s17 = ints_set(s16, 50, 71) in
  let s18 = ints_set(s17, 51, 48) in
  let s19 = ints_set(s18, 56, 80) in
  let s20 = ints_set(s19, 57, 82) in
  let s21 = ints_set(s20, 58, 71) in
  let s22 = ints_set(s21, 59, 48) in
  let s23 = ints_set(s22, 64, 80) in
  let s24 = ints_set(s23, 65, 82) in
  let s25 = ints_set(s24, 66, 71) in
  let s26 = ints_set(s25, 67, 48) in
  let s27 = ints_set(s26, 72, 80) in
  let s28 = ints_set(s27, 73, 82) in
  let s29 = ints_set(s28, 74, 71) in
  let s30 = ints_set(s29, 75, 48) in
  let s31 = ints_set(s30, 80, 80) in
  let s32 = ints_set(s31, 81, 82) in
  let s33 = ints_set(s32, 82, 71) in
  let s34 = ints_set(s33, 83, 48) in
  let s35 = ints_set(s34, 88, 80) in
  let s36 = ints_set(s35, 89, 82) in
  let s37 = ints_set(s36, 90, 71) in
  let s38 = ints_set(s37, 91, 48) in
  let s39 = ints_set(s38, 96, 80) in
  let s40 = ints_set(s39, 97, 82) in
  let s41 = ints_set(s40, 98, 71) in
  let s42 = ints_set(s41, 99, 48) in
  let s43 = ints_set(s42, 104, 80) in
  let s44 = ints_set(s43, 105, 82) in
  let s45 = ints_set(s44, 106, 71) in
  let s46 = ints_set(s45, 107, 48) in
  let s47 = ints_set(s46, 112, 80) in
  let s48 = ints_set(s47, 113, 82) in
  let s49 = ints_set(s48, 114, 71) in
  let s50 = ints_set(s49, 115, 48) in
  let s51 = ints_set(s50, 120, 80) in
  let s52 = ints_set(s51, 121, 82) in
  let s53 = ints_set(s52, 122, 71) in
  let s54 = ints_set(s53, 123, 48) in
  let s55 = ints_set(s54, 128, 80) in
  let s56 = ints_set(s55, 129, 82) in
  let s57 = ints_set(s56, 130, 71) in
  let s58 = ints_set(s57, 131, 48) in
  let s59 = ints_set(s58, 136, 80) in
  let s60 = ints_set(s59, 137, 82) in
  let s61 = ints_set(s60, 138, 71) in
  let s62 = ints_set(s61, 139, 48) in
  let s63 = ints_set(s62, 144, 80) in
  let s64 = ints_set(s63, 145, 82) in
  let s65 = ints_set(s64, 146, 71) in
  let s66 = ints_set(s65, 147, 48) in
  let s67 = ints_set(s66, 152, 80) in
  let s68 = ints_set(s67, 153, 82) in
  let s69 = ints_set(s68, 154, 71) in
  let s70 = ints_set(s69, 155, 48) in
  let s71 = ints_set(s70, 160, 80) in
  let s72 = ints_set(s71, 161, 82) in
  let s73 = ints_set(s72, 162, 71) in
  let s74 = ints_set(s73, 163, 48) in
  validate_and_store(s74, 168, 43, 0);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7905, 0) in
  let p = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7905, acc + p);

fn run_all(s0: ints) -> ints =
  let s1 = run_t0(s0) in
  let s2 = run_t1(s1) in
  let s3 = run_t2(s2) in
  let s4 = run_t3(s3) in
  let s5 = run_t4(s4) in
  let s6 = run_t5(s5) in
  let s7 = run_t6(s6) in
  let s8 = run_t7(s7) in
  let s9 = run_t8(s8) in
  let s10 = run_t9(s9) in
  let s11 = run_t10(s10) in
  let s12 = run_t11(s11) in
  let s13 = run_t12(s12) in
  let s14 = run_t13(s13) in
  let s15 = run_t14(s14) in
  let s16 = run_t15(s15) in
  let s17 = run_t16(s16) in
  let s18 = run_t17(s17) in
  let s19 = run_t18(s18) in
  let s20 = run_t19(s19) in
  let s21 = run_t20(s20) in
  let s22 = run_t21(s21) in
  let s23 = run_t22(s22) in
  let s24 = run_t23(s23) in
  let s25 = run_t24(s24) in
  let s26 = run_t25(s25) in
  let s27 = run_t26(s26) in
  let s28 = run_t27(s27) in
  let s29 = run_t28(s28) in
  let s30 = run_t29(s29) in
  let s31 = run_t30(s30) in
  let s32 = run_t31(s31) in
  let s33 = run_t32(s32) in
  let s34 = run_t33(s33) in
  let s35 = run_t34(s34) in
  let s36 = run_t35(s35) in
  let s37 = run_t36(s36) in
  let s38 = run_t37(s37) in
  let s39 = run_t38(s38) in
  let s40 = run_t39(s39) in
  let s41 = run_t40(s40) in
  let s42 = run_t41(s41) in
  let s43 = run_t42(s42) in
  let s44 = run_t43(s43) in
  s44;

fn main(s0: ints) -> ints =
  let s1 = run_all(s0) in
  let s2 = ints_set(s1, 7905, 0) in
  let s3 = iterate(sum_pass_step, 44, s2) in
  let pc = ints_get(s3, 7905, 0) in
  let all_ok = (pc == 44) ? 1 : 0 in
  let s4 = ints_set(s3, 7936, 1431193140) in
  let s5 = ints_set(s4, 7937, all_ok) in
  let s6 = ints_set(s5, 7938, pc) in
  let s7 = ints_set(s6, 7939, 44) in
  let s8 = ints_set(s7, 7940, all_ok) in
  let s9 = ints_set(s8, 7941, all_ok) in
  let s10 = ints_set(s9, 7942, all_ok) in
  ints_set(s10, 7943, 1);
