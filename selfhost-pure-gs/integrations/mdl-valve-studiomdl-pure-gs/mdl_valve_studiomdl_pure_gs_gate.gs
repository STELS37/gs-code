// Valve Source StudioMDL (.mdl) header parser & security verifier (Pure-GS zero-libc)
// Verifies "IDST" magic, LE32 version [44..49], 64-byte printable ASCII/NUL name,
// dataLength == buf_len, bone/hitbox/localanim/localseq/texture/bodypart count & index bounds.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u8(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn rd_le32_safe(s:ints, off:int) -> int =
  ((rd_u8(s, off + 3) & 128) != 0) ? -1 :
  rd_u8(s, off) + (rd_u8(s, off + 1) * 256) + (rd_u8(s, off + 2) * 65536) + (rd_u8(s, off + 3) * 16777216);

fn is_idst(s:ints, off:int) -> int =
  (rd_u8(s, off) == 73 && rd_u8(s, off + 1) == 68 && rd_u8(s, off + 2) == 83 && rd_u8(s, off + 3) == 84) ? 1 : 0;

fn is_name_byte_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn wr4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, c1) in
  let s3 = wr_u8(s2, off + 2, c2) in
  wr_u8(s3, off + 3, c3);

fn wr_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  let s2 = wr_u8(s1, off + 1, (v >> 8) & 255) in
  let s3 = wr_u8(s2, off + 2, (v >> 16) & 255) in
  wr_u8(s3, off + 3, (v >> 24) & 255);

// State slots (512..524):
//   512: buf_len, 515: err, 516: version, 517: data_length
//   518: bone_count, 519: hitbox_count, 520: localanim_count
//   521: localseq_count, 522: texture_count, 523: bodypart_count
//   524: name_bad

fn name_check_step(s:ints, i:int, unused:int) -> ints =
  (is_name_byte_ok(rd_u8(s, 12 + i)) == 1) ? s : w(s, 524, 1);

fn check_name(s:ints) -> ints =
  let s1 = w(s, 524, 0) in
  iterate(name_check_step, 64, s1, 0);

fn __l_save_counts_b(s:ints, la:int, ls:int, tx:int, bp:int) -> ints =
  let s1 = w(s, 520, la) in
  let s2 = w(s1, 521, ls) in
  let s3 = w(s2, 522, tx) in
  w(s3, 523, bp);

fn __l_check_tables_b(s:ints, buf_len:int, la:int, ls:int, tx:int, bp:int) -> ints =
  let lai = rd_le32_safe(s, 184) in
  let lsi = rd_le32_safe(s, 192) in
  let txi = rd_le32_safe(s, 208) in
  let bpi = rd_le32_safe(s, 236) in
  (la < 0 || la > 512) ? w(s, 515, 20) :
  (lai < 0 || lai > buf_len) ? w(s, 515, 21) :
  (ls < 0 || ls > 512) ? w(s, 515, 22) :
  (lsi < 0 || lsi > buf_len) ? w(s, 515, 23) :
  (tx < 0 || tx > 256) ? w(s, 515, 24) :
  (txi < 0 || txi > buf_len) ? w(s, 515, 25) :
  (bp < 0 || bp > 128) ? w(s, 515, 26) :
  (bpi < 0 || bpi > buf_len) ? w(s, 515, 27) :
  __l_save_counts_b(s, la, ls, tx, bp);

fn __l_check_tables_a(s:ints, buf_len:int) -> ints =
  let bc = rd_le32_safe(s, 156) in
  let bi = rd_le32_safe(s, 160) in
  let hc = rd_le32_safe(s, 172) in
  let hi = rd_le32_safe(s, 176) in
  (bc < 0 || bc > 256) ? w(s, 515, 10) :
  (bi < 244 || bi > buf_len) ? w(s, 515, 11) :
  (hc < 0 || hc > 128) ? w(s, 515, 12) :
  (hi < 0 || hi > buf_len) ? w(s, 515, 13) :
  let s1 = w(s, 518, bc) in
  let s2 = w(s1, 519, hc) in
  let la = rd_le32_safe(s2, 180) in
  let ls = rd_le32_safe(s2, 188) in
  let tx = rd_le32_safe(s2, 204) in
  let bp = rd_le32_safe(s2, 232) in
  __l_check_tables_b(s2, buf_len, la, ls, tx, bp);

fn __l_after_name(s:ints, buf_len:int) -> ints =
  (r(s, 524) != 0) ? w(s, 515, 5) :
  let dl = rd_le32_safe(s, 76) in
  (dl < 0 || dl != buf_len) ? w(s, 515, 6) :
  __l_check_tables_a(w(s, 517, dl), buf_len);

fn parse_mdl(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 512, buf_len) in
  let s1 = w(s0, 515, 0) in
  let s2 = w(s1, 524, 0) in
  (buf_len < 244) ? w(s2, 515, 1) :
  (is_idst(s2, 0) != 1) ? w(s2, 515, 2) :
  let ver = rd_le32_safe(s2, 4) in
  (ver < 44 || ver > 49) ? w(s2, 515, 3) :
  __l_after_name(check_name(w(s2, 516, ver)), buf_len);

// Test vector builder (valid 320-byte MDL header)
fn wr_valid_hdr_a(s:ints) -> ints =
  let s1 = wr4(s, 0, 73, 68, 83, 84) in   // "IDST"
  let s2 = wr_le32(s1, 4, 48) in          // version 48
  let s3 = wr4(s2, 12, 112, 108, 97, 121) in // "play"
  let s4 = wr4(s3, 16, 101, 114, 46, 109) in // "er.m"
  let s5 = wr4(s4, 20, 100, 108, 0, 0) in    // "dl\0\0"
  wr_le32(s5, 76, 320);                   // dataLength == 320

fn wr_valid_hdr_b(s:ints) -> ints =
  let s1 = wr_le32(s, 156, 12) in   // bone_count
  let s2 = wr_le32(s1, 160, 244) in // bone_index
  let s3 = wr_le32(s2, 172, 4) in   // hitbox_count
  let s4 = wr_le32(s3, 176, 260) in // hitbox_index
  let s5 = wr_le32(s4, 180, 2) in   // localanim_count
  let s6 = wr_le32(s5, 184, 280) in // localanim_index
  wr_le32(s6, 188, 3);              // localseq_count

fn wr_valid_hdr_c(s:ints) -> ints =
  let s1 = wr_le32(s, 192, 290) in  // localseq_index
  let s2 = wr_le32(s1, 204, 2) in   // texture_count
  let s3 = wr_le32(s2, 208, 300) in // texture_index
  let s4 = wr_le32(s3, 232, 1) in   // bodypart_count
  wr_le32(s4, 236, 310);            // bodypart_index

fn build_valid_mdl(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 320) in
  wr_valid_hdr_c(wr_valid_hdr_b(wr_valid_hdr_a(s0)));

fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  w(s, 4000 + idx, (ok != 0) ? 1 : 0);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == want) ? 1 : 0);

fn rec_ok_valid(s:ints, idx:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == 48 && r(s, 517) == 320 && r(s, 518) == 12 && r(s, 519) == 4) ? 1 : 0);

fn rec_ok_ver(s:ints, idx:int, ver:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == ver) ? 1 : 0);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_valid(parse_mdl(build_valid_mdl(s), 320), 0) in
  let s1 = rec_ok_ver(parse_mdl(wr_le32(build_valid_mdl(s0), 4, 44), 320), 1, 44) in
  let s2 = rec_ok_ver(parse_mdl(wr_le32(build_valid_mdl(s1), 4, 49), 320), 2, 49) in
  let s3 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s2), 156, 0), 320), 3, 0) in
  let s4 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s3), 156, 256), 320), 4, 0) in
  let s5 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s4), 160, 320), 320), 5, 0) in
  let s6 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s5), 172, 128), 320), 6, 0) in
  let s7 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s6), 180, 512), 320), 7, 0) in
  let s8 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s7), 188, 512), 320), 8, 0) in
  rec_err(parse_mdl(wr_le32(build_valid_mdl(s8), 204, 256), 320), 9, 0);

fn run_tests_b(s:ints) -> ints =
  let s10 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s), 232, 128), 320), 10, 0) in
  let s11 = rec_err(parse_mdl(wr_le32(wr_le32(build_valid_mdl(s10), 76, 244), 160, 244), 244), 11, 13) in
  let s12 = rec_err(parse_mdl(wr_le32(wr_le32(wr_le32(wr_le32(wr_le32(wr_le32(build_valid_mdl(s11), 76, 244), 176, 244), 184, 244), 192, 244), 208, 244), 236, 244), 244), 12, 0) in
  let s13 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s12), 12, 32), 320), 13, 0) in
  let s14 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s13), 75, 126), 320), 14, 0) in
  let s15 = rec_err(parse_mdl(build_valid_mdl(s14), 0), 15, 1) in
  let s16 = rec_err(parse_mdl(build_valid_mdl(s15), 243), 16, 1) in
  let s17 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s16), 0, 88), 320), 17, 2) in
  let s18 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s17), 3, 88), 320), 18, 2) in
  rec_err(parse_mdl(wr_le32(build_valid_mdl(s18), 4, 43), 320), 19, 3);

fn run_tests_c(s:ints) -> ints =
  let s20 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s), 4, 50), 320), 20, 3) in
  let s21 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s20), 7, 128), 320), 21, 3) in
  let s22 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s21), 12, 1), 320), 22, 5) in
  let s23 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s22), 20, 31), 320), 23, 5) in
  let s24 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s23), 75, 127), 320), 24, 5) in
  let s25 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s24), 76, 319), 320), 25, 6) in
  let s26 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s25), 76, 321), 320), 26, 6) in
  let s27 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s26), 79, 128), 320), 27, 6) in
  let s28 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s27), 156, 257), 320), 28, 10) in
  rec_err(parse_mdl(wr_u8(build_valid_mdl(s28), 159, 128), 320), 29, 10);

fn run_tests_d(s:ints) -> ints =
  let s30 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s), 160, 243), 320), 30, 11) in
  let s31 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s30), 160, 321), 320), 31, 11) in
  let s32 = rec_err(parse_mdl(wr_u8(build_valid_mdl(s31), 163, 128), 320), 32, 11) in
  let s33 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s32), 172, 129), 320), 33, 12) in
  let s34 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s33), 176, 321), 320), 34, 13) in
  let s35 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s34), 180, 513), 320), 35, 20) in
  let s36 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s35), 184, 321), 320), 36, 21) in
  let s37 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s36), 188, 513), 320), 37, 22) in
  let s38 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s37), 192, 321), 320), 38, 23) in
  let s39 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s38), 204, 257), 320), 39, 24) in
  let s40 = rec_err(parse_mdl(wr_le32(build_valid_mdl(s39), 208, 321), 320), 40, 25) in
  rec_err(parse_mdl(wr_le32(build_valid_mdl(s40), 232, 129), 320), 41, 26);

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
  let s8 = w(s7, 0, 1229214548) in
  let s9 = w(s8, 1, pc) in
  let s10 = w(s9, 2, 42) in
  w(s10, 3, (pc == 42) ? 1 : 0);
