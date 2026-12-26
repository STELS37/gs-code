// IPS binary patch ("PATCH" header, 24-bit BE hunk/RLE stream & "EOF" footer) validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Format:
//   0x00..0x04  ASCII magic == "PATCH" (80, 65, 84, 67, 72)
//   Hunks (flat iterative walk):
//     3-byte BE24 offset (0x454F46 = "EOF" terminates stream)
//     Normal hunk: BE16 size > 0, followed by `size` literal bytes (must fit in buf_len)
//     RLE hunk:    BE16 size == 0, BE16 rle_len >= 1, 1 fill byte (must fit in buf_len)
//   Footer:
//     Exact 3-byte "EOF" (0x45 0x4F 0x46) + optional 3-byte BE truncation size (0 or 3 trailing bytes)
//
// Memory map (geo=16384,0,0):
//   0..255        input IPS patch buffer
//   1024          err_code (0=OK, 1..7=error)
//   1025          total hunks
//   1026          normal hunks
//   1027          rle hunks
//   1028          has_trunc_suffix (0 or 1)
//   1029          final_pos (offset after EOF)
//   1035..1039    scratch (pos, done, err, norm_cnt, rle_cnt)
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x495053)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 256, s, 0);

fn read_be16(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn read_be24(s:ints, off:int) -> int =
  r(s, off) * 65536 + r(s, off + 1) * 256 + r(s, off + 2);

fn write_be16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, (val / 256) % 256), off + 1, val % 256);

fn write_be24(s:ints, off:int, val:int) -> ints =
  let b0 = (val / 65536) % 256 in
  let b1 = (val / 256) % 256 in
  let b2 = val % 256 in
  w(w(w(s, off, b0), off + 1, b1), off + 2, b2);

fn write_patch_magic(s:ints) -> ints =
  w(w(w(w(w(s, 0, 80), 1, 65), 2, 84), 3, 67), 4, 72);

fn write_eof(s:ints, off:int) -> ints =
  w(w(w(s, off, 69), off + 1, 79), off + 2, 70);

fn write_norm_hunk(s:ints, off:int, target:int, sz:int, fill:int) -> ints =
  let s1 = write_be24(s, off, target) in
  let s2 = write_be16(s1, off + 3, sz) in
  w(s2, off + 5, fill);

fn write_rle_hunk(s:ints, off:int, target:int, rlen:int, fill:int) -> ints =
  let s1 = write_be24(s, off, target) in
  let s2 = write_be16(s1, off + 3, 0) in
  let s3 = write_be16(s2, off + 5, rlen) in
  w(s3, off + 7, fill);

fn hunk_step(s:ints, i:int, buf_len:int) -> ints =
  let pos = r(s, 1035) in
  let done = r(s, 1036) in
  let err = r(s, 1037) in
  let norm_c = r(s, 1038) in
  let rle_c = r(s, 1039) in
  let skip = (done != 0 || err != 0) ? 1 : 0 in
  let trunc3 = (skip == 0 && pos + 3 > buf_len) ? 1 : 0 in
  let off = (skip == 0 && trunc3 == 0) ? read_be24(s, pos) : 0 in
  let is_eof = (skip == 0 && trunc3 == 0 && off == 4542278) ? 1 : 0 in
  let rem = buf_len - (pos + 3) in
  let eof_bad = (is_eof == 1 && rem != 0 && rem != 3) ? 1 : 0 in
  let has_trunc = (is_eof == 1 && rem == 3) ? 1 : r(s, 1028) in
  let trunc5 = (skip == 0 && trunc3 == 0 && is_eof == 0 && pos + 5 > buf_len) ? 1 : 0 in
  let sz = (skip == 0 && trunc3 == 0 && is_eof == 0 && trunc5 == 0) ? read_be16(s, pos + 3) : 0 in
  let is_norm = (skip == 0 && trunc3 == 0 && is_eof == 0 && trunc5 == 0 && sz > 0) ? 1 : 0 in
  let is_rle = (skip == 0 && trunc3 == 0 && is_eof == 0 && trunc5 == 0 && sz == 0) ? 1 : 0 in
  let norm_oob = (is_norm == 1 && pos + 5 + sz > buf_len) ? 1 : 0 in
  let rle_trunc = (is_rle == 1 && pos + 8 > buf_len) ? 1 : 0 in
  let rle_len = (is_rle == 1 && rle_trunc == 0) ? read_be16(s, pos + 5) : 0 in
  let rle_zero = (is_rle == 1 && rle_trunc == 0 && rle_len == 0) ? 1 : 0 in
  let n_err =
    skip == 1 ? err :
    trunc3 == 1 ? 3 :
    eof_bad == 1 ? 6 :
    trunc5 == 1 ? 4 :
    norm_oob == 1 ? 5 :
    rle_trunc == 1 ? 5 :
    rle_zero == 1 ? 7 : 0 in
  let n_done = (is_eof == 1 && eof_bad == 0) ? 1 : done in
  let n_pos =
    (skip == 1 || n_err != 0) ? pos :
    is_eof == 1 ? pos + 3 :
    is_norm == 1 ? pos + 5 + sz :
    pos + 8 in
  let n_norm = (skip == 0 && n_err == 0 && is_norm == 1) ? norm_c + 1 : norm_c in
  let n_rle = (skip == 0 && n_err == 0 && is_rle == 1) ? rle_c + 1 : rle_c in
  let s1 = w(s, 1035, n_pos) in
  let s2 = w(s1, 1036, n_done) in
  let s3 = w(s2, 1037, n_err) in
  let s4 = w(s3, 1038, n_norm) in
  let s5 = w(s4, 1039, n_rle) in
  w(s5, 1028, has_trunc);

fn validate_ips(s:ints, buf_len:int) -> ints =
  let m_ok = (r(s, 0) == 80 && r(s, 1) == 65 && r(s, 2) == 84 && r(s, 3) == 67 && r(s, 4) == 72) ? 1 : 0 in
  let hdr_err = buf_len < 8 ? 1 : (m_ok == 0 ? 2 : 0) in
  let s0 = w(w(w(w(w(w(s, 1035, 5), 1036, 0), 1037, hdr_err), 1038, 0), 1039, 0), 1028, 0) in
  let s1 = iterate(hunk_step, 32, s0, buf_len) in
  let done = r(s1, 1036) in
  let err_raw = r(s1, 1037) in
  let norm_c = r(s1, 1038) in
  let rle_c = r(s1, 1039) in
  let fpos = r(s1, 1035) in
  let final_err = err_raw != 0 ? err_raw : (done == 1 ? 0 : 3) in
  let s2 = w(s1, 1024, final_err) in
  let s3 = w(s2, 1025, norm_c + rle_c) in
  let s4 = w(s3, 1026, norm_c) in
  let s5 = w(s4, 1027, rle_c) in
  w(s5, 1029, fpos);

fn mark_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = r(s, slot) in
  w(s, 4096 + idx, v == expected ? 1 : 0);

fn mark_ok_field(s:ints, idx:int, slot:int, expected:int) -> ints =
  let e = r(s, 1024) in
  let v = r(s, slot) in
  w(s, 4096 + idx, (e == 0 && v == expected) ? 1 : 0);

fn base_ips(s:ints) -> ints = write_patch_magic(clear_buf(s));

fn run_group_a(s:ints) -> ints =
  // a0: minimal empty PATCH + EOF (8 bytes)
  let a0 = mark_eq(validate_ips(write_eof(base_ips(s), 5), 8), 0, 1024, 0) in
  // a1: empty PATCH + EOF + 3-byte truncation suffix (11 bytes)
  let a1 = mark_ok_field(validate_ips(write_be24(write_eof(base_ips(a0), 5), 8, 65536), 11), 1, 1028, 1) in
  // a2: 1 normal hunk (1 byte) + EOF
  let a2 = mark_ok_field(validate_ips(write_eof(write_norm_hunk(base_ips(a1), 5, 16, 1, 170), 11), 14), 2, 1025, 1) in
  // a3: 1 normal hunk (4 bytes) + EOF
  let a3 = mark_ok_field(validate_ips(write_eof(write_norm_hunk(base_ips(a2), 5, 256, 4, 1), 14), 17), 3, 1026, 1) in
  // a4: 1 normal hunk (16 bytes) + EOF
  let a4 = mark_eq(validate_ips(write_eof(write_norm_hunk(base_ips(a3), 5, 0, 16, 255), 26), 29), 4, 1024, 0) in
  // a5: 1 RLE hunk (len=1) + EOF
  let a5 = mark_ok_field(validate_ips(write_eof(write_rle_hunk(base_ips(a4), 5, 32, 1, 90), 13), 16), 5, 1027, 1) in
  // a6: 1 RLE hunk (len=65535) + EOF
  let a6 = mark_eq(validate_ips(write_eof(write_rle_hunk(base_ips(a5), 5, 4096, 65535, 0), 13), 16), 6, 1024, 0) in
  // a7: 1 RLE hunk + 3-byte truncation suffix
  let a7 = mark_ok_field(validate_ips(write_be24(write_eof(write_rle_hunk(base_ips(a6), 5, 8192, 10, 66), 13), 16, 32768), 19), 7, 1028, 1) in
  // a8: 1 normal + 1 RLE + EOF
  let p8 = write_eof(write_rle_hunk(write_norm_hunk(base_ips(a7), 5, 16, 3, 1), 13, 64, 8, 2), 21) in
  let a8 = mark_ok_field(validate_ips(p8, 24), 8, 1025, 2) in
  // a9: verify normal count == 1 in mixed
  let p9 = write_eof(write_rle_hunk(write_norm_hunk(base_ips(a8), 5, 16, 3, 1), 13, 64, 8, 2), 21) in
  let a9 = mark_ok_field(validate_ips(p9, 24), 9, 1026, 1) in
  // a10: verify rle count == 1 in mixed
  let p10 = write_eof(write_rle_hunk(write_norm_hunk(base_ips(a9), 5, 16, 3, 1), 13, 64, 8, 2), 21) in
  let a10 = mark_ok_field(validate_ips(p10, 24), 10, 1027, 1) in
  // a11: 2 normal hunks + EOF
  let p11 = write_eof(write_norm_hunk(write_norm_hunk(base_ips(a10), 5, 0, 2, 11), 12, 100, 3, 22), 20) in
  let a11 = mark_ok_field(validate_ips(p11, 23), 11, 1026, 2) in
  // a12: 2 RLE hunks + EOF
  let p12 = write_eof(write_rle_hunk(write_rle_hunk(base_ips(a11), 5, 0, 5, 1), 13, 50, 10, 2), 21) in
  let a12 = mark_ok_field(validate_ips(p12, 24), 12, 1027, 2) in
  // a13: 3 normal hunks + EOF
  let p13 = write_eof(write_norm_hunk(write_norm_hunk(write_norm_hunk(base_ips(a12), 5, 1, 1, 1), 11, 2, 1, 2), 17, 3, 1, 3), 23) in
  let a13 = mark_ok_field(validate_ips(p13, 26), 13, 1025, 3) in
  // a14: offset 0x000000 normal hunk
  let a14 = mark_eq(validate_ips(write_eof(write_norm_hunk(base_ips(a13), 5, 0, 1, 0), 11), 14), 14, 1024, 0) in
  // a15: offset 0xFFFFFF normal hunk
  let a15 = mark_eq(validate_ips(write_eof(write_norm_hunk(base_ips(a14), 5, 16777215, 1, 0), 11), 14), 15, 1024, 0) in
  // a16: offset 0x454F45 (just below EOF)
  let a16 = mark_eq(validate_ips(write_eof(write_norm_hunk(base_ips(a15), 5, 4542277, 1, 0), 11), 14), 16, 1024, 0) in
  // a17: offset 0x454F47 (just above EOF)
  let a17 = mark_eq(validate_ips(write_eof(write_norm_hunk(base_ips(a16), 5, 4542279, 1, 0), 11), 14), 17, 1024, 0) in
  // a18: verify final_pos == 8 for empty PATCH+EOF
  let a18 = mark_ok_field(validate_ips(write_eof(base_ips(a17), 5), 8), 18, 1029, 8) in
  // a19: verify final_pos == 14 for 1-byte normal hunk
  let a19 = mark_ok_field(validate_ips(write_eof(write_norm_hunk(base_ips(a18), 5, 16, 1, 0), 11), 14), 19, 1029, 14) in
  // a20: verify has_trunc == 0 when no suffix
  let a20 = mark_ok_field(validate_ips(write_eof(base_ips(a19), 5), 8), 20, 1028, 0) in
  // a21: 1 normal hunk + 3-byte truncation suffix
  mark_ok_field(validate_ips(write_be24(write_eof(write_norm_hunk(base_ips(a20), 5, 10, 2, 77), 12), 15, 1024), 18), 21, 1028, 1);

fn run_group_b(s:ints) -> ints =
  // b0..b2: truncated header -> err 1
  let b0 = mark_eq(validate_ips(write_eof(base_ips(s), 5), 0), 22, 1024, 1) in
  let b1 = mark_eq(validate_ips(write_eof(base_ips(b0), 5), 4), 23, 1024, 1) in
  let b2 = mark_eq(validate_ips(write_eof(base_ips(b1), 5), 7), 24, 1024, 1) in
  // b3..b7: bad PATCH magic -> err 2
  let b3 = mark_eq(validate_ips(w(write_eof(base_ips(b2), 5), 0, 112), 8), 25, 1024, 2) in
  let b4 = mark_eq(validate_ips(w(write_eof(base_ips(b3), 5), 1, 66), 8), 26, 1024, 2) in
  let b5 = mark_eq(validate_ips(w(write_eof(base_ips(b4), 5), 2, 85), 8), 27, 1024, 2) in
  let b6 = mark_eq(validate_ips(w(write_eof(base_ips(b5), 5), 3, 68), 8), 28, 1024, 2) in
  let b7 = mark_eq(validate_ips(w(write_eof(base_ips(b6), 5), 4, 73), 8), 29, 1024, 2) in
  // b8..b10: missing EOF / truncated 3-byte offset -> err 3
  let b8 = mark_eq(validate_ips(write_norm_hunk(base_ips(b7), 5, 16, 1, 0), 11), 30, 1024, 3) in
  let b9 = mark_eq(validate_ips(write_norm_hunk(base_ips(b8), 5, 16, 1, 0), 12), 31, 1024, 3) in
  let b10 = mark_eq(validate_ips(write_norm_hunk(base_ips(b9), 5, 16, 1, 0), 13), 32, 1024, 3) in
  // b11..b12: truncated hunk size -> err 4
  let b11 = mark_eq(validate_ips(write_be24(base_ips(b10), 5, 16), 8), 33, 1024, 4) in
  let b12 = mark_eq(validate_ips(write_be24(base_ips(b11), 5, 16), 9), 34, 1024, 4) in
  // b13..b16: OOB normal hunk payload / truncated RLE -> err 5
  let b13 = mark_eq(validate_ips(write_norm_hunk(base_ips(b12), 5, 16, 10, 1), 15), 35, 1024, 5) in
  let b14 = mark_eq(validate_ips(write_norm_hunk(base_ips(b13), 5, 16, 1, 1), 10), 36, 1024, 5) in
  let b15 = mark_eq(validate_ips(write_rle_hunk(base_ips(b14), 5, 16, 5, 1), 10), 37, 1024, 5) in
  let b16 = mark_eq(validate_ips(write_rle_hunk(base_ips(b15), 5, 16, 5, 1), 12), 38, 1024, 5) in
  // b17..b19: bad trailing byte count after EOF -> err 6
  let b17 = mark_eq(validate_ips(write_eof(base_ips(b16), 5), 9), 39, 1024, 6) in
  let b18 = mark_eq(validate_ips(write_eof(base_ips(b17), 5), 10), 40, 1024, 6) in
  let b19 = mark_eq(validate_ips(write_eof(base_ips(b18), 5), 12), 41, 1024, 6) in
  // b20..b21: zero RLE length -> err 7
  let b20 = mark_eq(validate_ips(write_eof(write_rle_hunk(base_ips(b19), 5, 16, 0, 99), 13), 16), 42, 1024, 7) in
  mark_eq(validate_ips(write_eof(write_rle_hunk(base_ips(b20), 5, 0, 0, 0), 13), 16), 43, 1024, 7);

fn tally_a_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4096 + i) in
  let cur = r(s, 16004) in
  w(s, 16004, cur + ok);

fn tally_b_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4118 + i) in
  let cur = r(s, 16001) in
  w(s, 16001, cur + ok);

fn first_fail_step(s:ints, i:int, ctx:int) -> ints =
  let ff = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  let nff = (ff == 0 && ok != 1) ? i + 1 : ff in
  w(s, 16003, nff);

fn main(s:ints) -> ints =
  let s1 = run_group_a(s) in
  let s2 = run_group_b(s1) in
  let s3 = w(w(w(s2, 16004, 0), 16001, 0), 16003, 0) in
  let s4 = iterate(tally_a_step, 22, s3, 0) in
  let s5 = iterate(tally_b_step, 22, s4, 0) in
  let s6 = iterate(first_fail_step, 44, s5, 0) in
  let a_pass = r(s6, 16004) in
  let b_pass = r(s6, 16001) in
  let passed = a_pass + b_pass in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = b_pass == 22 ? 1 : 0 in
  let s7 = w(s6, 16000, overall) in
  let s8 = w(s7, 16001, passed) in
  let s9 = w(s8, 16002, 44) in
  let s10 = w(s9, 16005, b_ok) in
  w(s10, 16006, 4804691);
