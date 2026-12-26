// ndif_apple_disk_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Apple NDIF / DiskCopy 6.x "bcem"/"mish" header & block-map validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x4E444901 = 1313097985)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rbe32_pos(s:ints, i:int) -> int =
  (u8(s, i) & 127) * 16777216 + u8(s, i + 1) * 65536 + u8(s, i + 2) * 256 + u8(s, i + 3);

fn rbe32_zero(s:ints, i:int) -> int =
  (u8(s, i) == 0 && u8(s, i + 1) == 0 && u8(s, i + 2) == 0 && u8(s, i + 3) == 0) ? 1 : 0;

fn wbe32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, (v / 16777216) & 127, (v / 65536) & 255, (v / 256) & 255, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn tag_kind_at(s:ints) -> int =
  (u8(s, 0) == 98 && u8(s, 1) == 99 && u8(s, 2) == 101 && u8(s, 3) == 109) ? 1 :
  (u8(s, 0) == 109 && u8(s, 1) == 105 && u8(s, 2) == 115 && u8(s, 3) == 104) ? 2 : 0;

fn is_term_at(s:ints, off:int) -> int =
  (u8(s, off) == 255 && u8(s, off + 1) == 255 && u8(s, off + 2) == 255 && u8(s, off + 3) == 255) ? 1 : 0;

fn is_chunk_type_ok(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 == 0 && b1 == 0 && b2 == 0 && (b3 == 0 || b3 == 2 || b3 == 5 || b3 == 6 || b3 == 7)) ? 1 :
  (b0 == 128 && b1 == 0 && b2 == 0 && (b3 == 5 || b3 == 6)) ? 1 :
  (b0 == 255 && b1 == 255 && b2 == 255 && b3 == 255) ? 1 : 0;

fn __l_chunk_data(s:ints, off:int, buf_len:int) -> ints =
  (u8(s, off + 4) >= 128 || u8(s, off + 8) >= 128) ? __l_fail(s, 12) :
  let c_off = rbe32_pos(s, off + 4) in
  let c_len = rbe32_pos(s, off + 8) in
  (c_off > buf_len || c_len > buf_len - c_off) ? __l_fail(s, 12) : s;

fn __l_chunk_body(s:ints, off:int, buf_len:int) -> ints =
  let b0 = u8(s, off) in
  let b1 = u8(s, off + 1) in
  let b2 = u8(s, off + 2) in
  let b3 = u8(s, off + 3) in
  is_chunk_type_ok(b0, b1, b2, b3) == 0 ? __l_fail(s, 11) :
  (b0 == 255 && b1 == 255 && b2 == 255 && b3 == 255) ? w(s, 1030, 1) :
  __l_chunk_data(s, off, buf_len);

fn chunk_step(s:ints, i:int, buf_len:int) -> ints =
  let err = r(s, 1024) in
  let bc = r(s, 1028) in
  (err != 0 || i >= bc) ? s :
  __l_chunk_body(s, 128 + i * 12, buf_len);

fn __l_check_chunks(s:ints, bc:int, buf_len:int) -> ints =
  (128 + bc * 12) > buf_len ? __l_fail(s, 10) :
  let s1 = iterate(chunk_step, bc, s, buf_len) in
  r(s1, 1024) != 0 ? s1 :
  (r(s1, 1030) == 0 || is_term_at(s1, 128 + (bc - 1) * 12) == 0) ? __l_fail(s1, 13) :
  w(s1, 1029, bc);

fn __l_p3(s:ints, buf_len:int) -> ints =
  (u8(s, 28) != 0 || u8(s, 29) != 0 || u8(s, 30) != 0 || u8(s, 31) > 2) ? __l_fail(s, 8) :
  let crc = u8(s, 31) in
  u8(s, 32) >= 128 ? __l_fail(s, 9) :
  let bc = rbe32_pos(s, 32) in
  (bc < 1 || bc > 32) ? __l_fail(s, 9) :
  let s1 = w(w(s, 1027, crc), 1028, bc) in
  __l_check_chunks(s1, bc, buf_len);

fn __l_p2(s:ints, buf_len:int) -> ints =
  rbe32_zero(s, 12) == 0 ? __l_fail(s, 6) :
  rbe32_zero(s, 20) == 0 ? __l_fail(s, 7) :
  u8(s, 24) >= 128 ? __l_fail(s, 7) :
  let sib = rbe32_pos(s, 24) in
  sib < 1 ? __l_fail(s, 7) :
  __l_p3(w(s, 1026, sib), buf_len);

fn __l_p1(s:ints, buf_len:int) -> ints =
  let tk = tag_kind_at(s) in
  tk == 0 ? __l_fail(s, 2) :
  (u8(s, 4) != 1 || u8(s, 5) != 0) ? __l_fail(s, 3) :
  (u8(s, 6) != 0 || u8(s, 7) != 0) ? __l_fail(s, 4) :
  rbe32_zero(s, 8) == 0 ? __l_fail(s, 5) :
  __l_p2(w(s, 1025, tk), buf_len);

fn validate_ndif(s:ints, buf_len:int) -> ints =
  let s1 = w(zero_range(s, 1024, 16), 1031, buf_len) in
  (buf_len < 128 || buf_len > 2048) ? __l_fail(s1, 1) :
  __l_p1(s1, buf_len);

fn put_chunk(s:ints, idx:int, b0:int, b1:int, b2:int, b3:int, c_off:int, c_len:int) -> ints =
  let off = 128 + idx * 12 in
  wbe32(wbe32(wb4(s, off, b0, b1, b2, b3), off + 4, c_off), off + 8, c_len);

fn put_term(s:ints, idx:int) -> ints =
  put_chunk(s, idx, 255, 255, 255, 255, 0, 0);

fn build_bcem(s:ints, sib:int, crc:int, bc:int) -> ints =
  let s1 = zero_range(s, 0, 640) in
  let s2 = wb4(s1, 0, 98, 99, 101, 109) in
  let s3 = wb2(s2, 4, 1, 0) in
  let s4 = wbe32(s3, 24, sib) in
  let s5 = wbe32(s4, 28, crc) in
  wbe32(s5, 32, bc);

fn build_valid_1c(s:ints, b0:int, b1:int, b2:int, b3:int, c_off:int, c_len:int) -> ints =
  let s1 = build_bcem(s, 16, 1, 2) in
  put_term(put_chunk(s1, 0, b0, b1, b2, b3, c_off, c_len), 1);

fn fill_raw_step(s:ints, i:int, bc:int) -> ints =
  i == (bc - 1) ? put_term(s, i) : put_chunk(s, i, 0, 0, 0, 5, 0, 128);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let f = r(s, 7944 + i) in
  let s1 = f != 0 ? w(s, 7937, r(s, 7937) + 1) : s in
  (f == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn run_ok_1c(s:ints, idx:int, b0:int, b1:int, b2:int, b3:int, c_off:int, c_len:int) -> ints =
  let s1 = validate_ndif(build_valid_1c(s, b0, b1, b2, b3, c_off, c_len), 152) in
  record_check(s1, idx, (r(s1, 1024) == 0 && r(s1, 1029) == 2 && r(s1, 1030) == 1) ? 1 : 0);

fn run_err_1c(s:ints, idx:int, b0:int, b1:int, b2:int, b3:int, exp_err:int) -> ints =
  let s1 = validate_ndif(build_valid_1c(s, b0, b1, b2, b3, 0, 128), 152) in
  record_check(s1, idx, r(s1, 1024) == exp_err ? 1 : 0);

fn run_hdr_byte_err(s:ints, idx:int, off:int, val:int, exp_err:int) -> ints =
  let s1 = w(put_term(build_bcem(s, 16, 1, 1), 0), off, val) in
  let s2 = validate_ndif(s1, 140) in
  record_check(s2, idx, r(s2, 1024) == exp_err ? 1 : 0);

fn run_valid_batch1(s:ints) -> ints =
  let s0 = validate_ndif(put_term(build_bcem(s, 1, 0, 1), 0), 140) in
  let r0 = record_check(s0, 0, (r(s0, 1024) == 0 && r(s0, 1025) == 1 && r(s0, 1029) == 1) ? 1 : 0) in
  let s1 = validate_ndif(wb4(put_term(build_bcem(r0, 64, 1, 1), 0), 0, 109, 105, 115, 104), 140) in
  let r1 = record_check(s1, 1, (r(s1, 1024) == 0 && r(s1, 1025) == 2) ? 1 : 0) in
  let s2 = validate_ndif(put_term(build_bcem(r1, 32, 2, 1), 0), 140) in
  let r2 = record_check(s2, 2, (r(s2, 1024) == 0 && r(s2, 1027) == 2) ? 1 : 0) in
  let r3 = run_ok_1c(r2, 3, 0, 0, 0, 0, 0, 0) in
  let r4 = run_ok_1c(r3, 4, 0, 0, 0, 2, 0, 0) in
  let r5 = run_ok_1c(r4, 5, 0, 0, 0, 5, 0, 128) in
  run_ok_1c(r5, 6, 0, 0, 0, 6, 16, 64);

fn run_valid_batch2(s:ints) -> ints =
  let r7 = run_ok_1c(s, 7, 0, 0, 0, 7, 0, 152) in
  let r8 = run_ok_1c(r7, 8, 128, 0, 0, 5, 100, 52) in
  let r9 = run_ok_1c(r8, 9, 128, 0, 0, 6, 152, 0) in
  let s10 = validate_ndif(iterate(fill_raw_step, 32, build_bcem(r9, 1024, 1, 32), 32), 512) in
  let r10 = record_check(s10, 10, (r(s10, 1024) == 0 && r(s10, 1028) == 32 && r(s10, 1029) == 32) ? 1 : 0) in
  let v11 = validate_ndif(wbe32(put_term(build_bcem(r10, 16, 0, 1), 0), 16, 255), 140) in
  let r11 = record_check(v11, 11, r(v11, 1024) == 0 ? 1 : 0) in
  let s12 = put_term(build_bcem(r11, 1048576, 1, 1), 0) in
  let r12 = validate_ndif(s12, 140) in
  record_check(r12, 12, (r(r12, 1024) == 0 && r(r12, 1026) == 1048576) ? 1 : 0);

fn run_valid_batch3(s:ints) -> ints =
  let s13 = build_bcem(s, 100, 2, 4) in
  let s13a = put_chunk(s13, 0, 0, 0, 0, 0, 0, 0) in
  let s13b = put_chunk(s13a, 1, 128, 0, 0, 5, 0, 128) in
  let s13c = put_chunk(s13b, 2, 128, 0, 0, 6, 128, 48) in
  let s13d = put_term(s13c, 3) in
  let r13 = validate_ndif(s13d, 176) in
  let c13 = record_check(r13, 13, (r(r13, 1024) == 0 && r(r13, 1029) == 4) ? 1 : 0) in
  let s14 = validate_ndif(put_term(build_bcem(c13, 16, 1, 1), 0), 1024) in
  record_check(s14, 14, r(s14, 1024) == 0 ? 1 : 0);

fn run_err_batch1(s:ints) -> ints =
  let v15 = validate_ndif(put_term(build_bcem(s, 16, 1, 1), 0), 0) in
  let r15 = record_check(v15, 15, r(v15, 1024) == 1 ? 1 : 0) in
  let v16 = validate_ndif(put_term(build_bcem(r15, 16, 1, 1), 0), 127) in
  let r16 = record_check(v16, 16, r(v16, 1024) == 1 ? 1 : 0) in
  let v17 = validate_ndif(put_term(build_bcem(r16, 16, 1, 1), 0), 2049) in
  let r17 = record_check(v17, 17, r(v17, 1024) == 1 ? 1 : 0) in
  let r18 = run_hdr_byte_err(r17, 18, 0, 88, 2) in
  let r19 = run_hdr_byte_err(r18, 19, 3, 110, 2) in
  let s20 = wb4(put_term(build_bcem(r19, 16, 1, 1), 0), 0, 109, 105, 115, 120) in
  let v20 = validate_ndif(s20, 140) in
  let r20 = record_check(v20, 20, r(v20, 1024) == 2 ? 1 : 0) in
  let r21 = run_hdr_byte_err(r20, 21, 4, 2, 3) in
  run_hdr_byte_err(r21, 22, 5, 1, 3);

fn run_err_batch2(s:ints) -> ints =
  let r23 = run_hdr_byte_err(s, 23, 6, 1, 4) in
  let r24 = run_hdr_byte_err(r23, 24, 7, 1, 4) in
  let r25 = run_hdr_byte_err(r24, 25, 8, 1, 5) in
  let r26 = run_hdr_byte_err(r25, 26, 11, 1, 5) in
  let r27 = run_hdr_byte_err(r26, 27, 15, 1, 6) in
  let r28 = run_hdr_byte_err(r27, 28, 23, 1, 7) in
  let r29 = run_hdr_byte_err(r28, 29, 24, 128, 7) in
  let v30 = validate_ndif(put_term(build_bcem(r29, 0, 1, 1), 0), 140) in
  record_check(v30, 30, r(v30, 1024) == 7 ? 1 : 0);

fn run_err_batch3(s:ints) -> ints =
  let r31 = run_hdr_byte_err(s, 31, 31, 3, 8) in
  let r32 = run_hdr_byte_err(r31, 32, 30, 1, 8) in
  let v33 = validate_ndif(put_term(build_bcem(r32, 16, 1, 0), 0), 140) in
  let r33 = record_check(v33, 33, r(v33, 1024) == 9 ? 1 : 0) in
  let v34 = validate_ndif(put_term(build_bcem(r33, 16, 1, 33), 0), 600) in
  let r34 = record_check(v34, 34, r(v34, 1024) == 9 ? 1 : 0) in
  let v35 = validate_ndif(put_term(build_bcem(r34, 16, 1, 1), 0), 139) in
  let r35 = record_check(v35, 35, r(v35, 1024) == 10 ? 1 : 0) in
  let v36 = validate_ndif(build_valid_1c(r35, 0, 0, 0, 5, 0, 128), 140) in
  record_check(v36, 36, r(v36, 1024) == 10 ? 1 : 0);

fn run_err_batch4(s:ints) -> ints =
  let r37 = run_err_1c(s, 37, 0, 0, 0, 1, 11) in
  let r38 = run_err_1c(r37, 38, 0, 0, 0, 3, 11) in
  let r39 = run_err_1c(r38, 39, 128, 0, 0, 7, 11) in
  let r40 = run_err_1c(r39, 40, 255, 255, 255, 254, 11) in
  let s41 = w(build_valid_1c(r40, 0, 0, 0, 5, 0, 16), 132, 128) in
  let v41 = validate_ndif(s41, 152) in
  let r41 = record_check(v41, 41, r(v41, 1024) == 12 ? 1 : 0) in
  let s42 = w(build_valid_1c(r41, 0, 0, 0, 5, 0, 16), 136, 128) in
  let v42 = validate_ndif(s42, 152) in
  let r42 = record_check(v42, 42, r(v42, 1024) == 12 ? 1 : 0) in
  let v43 = validate_ndif(build_valid_1c(r42, 0, 0, 0, 5, 100, 53), 152) in
  record_check(v43, 43, r(v43, 1024) == 12 ? 1 : 0);

fn run_err_batch5(s:ints) -> ints =
  let s44 = put_chunk(build_bcem(s, 16, 1, 2), 0, 0, 0, 0, 5, 0, 128) in
  let s44b = put_chunk(s44, 1, 0, 0, 0, 0, 0, 0) in
  let v44 = validate_ndif(s44b, 152) in
  let r44 = record_check(v44, 44, r(v44, 1024) == 13 ? 1 : 0) in
  let s45 = put_chunk(build_bcem(r44, 16, 1, 3), 0, 0, 0, 0, 5, 0, 100) in
  let s45b = put_chunk(s45, 1, 64, 0, 0, 5, 0, 16) in
  let s45c = put_term(s45b, 2) in
  let v45 = validate_ndif(s45c, 164) in
  record_check(v45, 45, r(v45, 1024) == 11 ? 1 : 0);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1313097985);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_valid_batch1(s0) in
  let s2 = run_valid_batch2(s1) in
  let s3 = run_valid_batch3(s2) in
  let s4 = run_err_batch1(s3) in
  let s5 = run_err_batch2(s4) in
  let s6 = run_err_batch3(s5) in
  let s7 = run_err_batch4(s6) in
  let s8 = run_err_batch5(s7) in
  finalize(s8, 46);
