// Acorn ARM Object Format (AOF/ALF) chunk file header (0xC5E61130) & directory validator
// Pure GS zero-libc ELF64 (strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn clr_cb(s: ints, i: int, _p: int) -> ints = w(s, i, 0);
fn clear_buf(s: ints) -> ints = iterate(clr_cb, 1088, s, 0);

fn read_le32_pos(s: ints, off: int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  ((b3 & 127) << 24) | (b2 << 16) | (b1 << 8) | b0;

fn check_byte_cb(s: ints, i: int, _p: int) -> ints =
  let blen = r(s, 1490) in
  let v = r(s, i) in
  let bad = (i < blen && (v < 0 || v > 255)) ? 1 : 0 in
  let cur = r(s, 1491) in
  w(s, 1491, cur + bad);

fn is_print(c: int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn id_ok8(s: ints, off: int) -> int =
  (is_print(r(s, off)) == 1 &&
   is_print(r(s, off + 1)) == 1 &&
   is_print(r(s, off + 2)) == 1 &&
   is_print(r(s, off + 3)) == 1 &&
   is_print(r(s, off + 4)) == 1 &&
   is_print(r(s, off + 5)) == 1 &&
   is_print(r(s, off + 6)) == 1 &&
   is_print(r(s, off + 7)) == 1) ? 1 : 0;

fn check_chunk_cb(s: ints, i: int, _p: int) -> ints =
  let active = r(s, 1492) in
  let nchunks = r(s, 1493) in
  let hend = r(s, 1494) in
  let blen = r(s, 1495) in
  let cerr = r(s, 1496) in
  let run = (active == 1 && i < nchunks && cerr == 0) ? 1 : 0 in
  let off = (run == 1) ? (12 + (i << 4)) : 12 in
  let ok_id = (run == 1) ? id_ok8(s, off) : 1 in
  let fo_hi = (run == 1) ? r(s, off + 11) : 0 in
  let sz_hi = (run == 1) ? r(s, off + 15) : 0 in
  let fo = (run == 1) ? read_le32_pos(s, off + 8) : hend in
  let sz = (run == 1) ? read_le32_pos(s, off + 12) : 0 in
  let next_err =
    (run == 0) ? cerr :
    (ok_id == 0) ? 7 :
    (fo_hi >= 128 || sz_hi >= 128) ? 8 :
    (fo < hend) ? 9 :
    (fo > blen || sz > (blen - fo)) ? 10 :
    0 in
  w(s, 1496, next_err);

fn is_aof_magic(s: ints) -> int =
  (r(s, 0) == 48 && r(s, 1) == 17 && r(s, 2) == 230 && r(s, 3) == 197) ? 1 : 0;

fn validate_aof(s: ints, buf_len: int) -> ints =
  let safe_blen = (buf_len >= 0 && buf_len <= 1088) ? buf_len : 1088 in
  let s1 = w(s, 1490, safe_blen) in
  let s2 = w(s1, 1491, 0) in
  let s3 = iterate(check_byte_cb, 1088, s2, 0) in
  let bad_bytes = r(s3, 1491) in
  let magic_ok = is_aof_magic(s3) in
  let mc_hi = r(s3, 7) in
  let max_c = read_le32_pos(s3, 4) in
  let nc_hi = r(s3, 11) in
  let num_c = read_le32_pos(s3, 8) in
  let hdr_end = 12 + (max_c << 4) in
  let hdr_ok = (buf_len >= 12 && bad_bytes == 0 && magic_ok == 1 && mc_hi < 128 && max_c >= 1 && max_c <= 64 && nc_hi < 128 && num_c <= max_c && hdr_end <= buf_len) ? 1 : 0 in
  let s4 = w(s3, 1492, hdr_ok) in
  let s5 = w(s4, 1493, (hdr_ok == 1) ? num_c : 0) in
  let s6 = w(s5, 1494, (hdr_ok == 1) ? hdr_end : 12) in
  let s7 = w(s6, 1495, safe_blen) in
  let s8 = w(s7, 1496, 0) in
  let s9 = iterate(check_chunk_cb, 64, s8, 0) in
  let cerr = r(s9, 1496) in
  let err =
    (buf_len < 12) ? 1 :
    (bad_bytes > 0) ? 2 :
    (magic_ok == 0) ? 3 :
    (mc_hi >= 128 || max_c < 1 || max_c > 64) ? 4 :
    (nc_hi >= 128 || num_c > max_c) ? 5 :
    (hdr_end > buf_len) ? 6 :
    cerr in
  let s10 = w(s9, 1500, magic_ok) in
  let s11 = w(s10, 1501, max_c) in
  let s12 = w(s11, 1502, num_c) in
  let s13 = w(s12, 1503, hdr_end) in
  let s14 = w(s13, 1504, (err == 0) ? 1 : 0) in
  w(s14, 1509, err);

fn put_le32(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, v & 255) in
  let s2 = w(s1, off + 1, (v >> 8) & 255) in
  let s3 = w(s2, off + 2, (v >> 16) & 255) in
  w(s3, off + 3, (v >> 24) & 255);

fn put_id_head(s: ints, off: int) -> ints =
  let s1 = w(s, off, 79) in
  let s2 = w(s1, off + 1, 66) in
  let s3 = w(s2, off + 2, 74) in
  let s4 = w(s3, off + 3, 95) in
  let s5 = w(s4, off + 4, 72) in
  let s6 = w(s5, off + 5, 69) in
  let s7 = w(s6, off + 6, 65) in
  w(s7, off + 7, 68);

fn put_id_area(s: ints, off: int) -> ints =
  let s1 = w(s, off, 79) in
  let s2 = w(s1, off + 1, 66) in
  let s3 = w(s2, off + 2, 74) in
  let s4 = w(s3, off + 3, 95) in
  let s5 = w(s4, off + 4, 65) in
  let s6 = w(s5, off + 5, 82) in
  let s7 = w(s6, off + 6, 69) in
  w(s7, off + 7, 65);

fn put_chunk(s: ints, idx: int, fo: int, sz: int) -> ints =
  let off = 12 + (idx << 4) in
  let s1 = put_id_head(s, off) in
  let s2 = put_le32(s1, off + 8, fo) in
  put_le32(s2, off + 12, sz);

fn make_base(s: ints, max_c: int, num_c: int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = w(s1, 0, 48) in
  let s3 = w(s2, 1, 17) in
  let s4 = w(s3, 2, 230) in
  let s5 = w(s4, 3, 197) in
  let s6 = put_le32(s5, 4, max_c) in
  put_le32(s6, 8, num_c);

fn rec_test(s: ints, tid: int, exp: int) -> ints =
  let got = r(s, 1509) in
  let ok = (got == exp) ? 1 : 0 in
  let s1 = w(s, 7000 + tid, ok) in
  w(s1, 7100 + tid, got);

// Group 1: Framing, byte range, magic, max_chunks, num_chunks (tests 0..15)
fn t00(s: ints) -> ints = rec_test(validate_aof(make_base(s, 1, 0), 28), 0, 0);
fn t01(s: ints) -> ints = rec_test(validate_aof(make_base(s, 4, 0), 76), 1, 0);
fn t02(s: ints) -> ints = rec_test(validate_aof(make_base(s, 64, 0), 1036), 2, 0);
fn t03(s: ints) -> ints = rec_test(validate_aof(make_base(s, 1, 0), 11), 3, 1);
fn t04(s: ints) -> ints = rec_test(validate_aof(make_base(s, 1, 0), 0), 4, 1);
fn t05(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 12, 256), 28), 5, 2);
fn t06(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 13, -1), 28), 6, 2);
fn t07(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 0, 49), 28), 7, 3);
fn t08(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 3, 196), 28), 8, 3);
fn t09(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 1, 0), 28), 9, 3);
fn t10(s: ints) -> ints = rec_test(validate_aof(make_base(s, 0, 0), 28), 10, 4);
fn t11(s: ints) -> ints = rec_test(validate_aof(make_base(s, 65, 0), 1088), 11, 4);
fn t12(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 7, 128), 28), 12, 4);
fn t13(s: ints) -> ints = rec_test(validate_aof(make_base(s, 1, 2), 64), 13, 5);
fn t14(s: ints) -> ints = rec_test(validate_aof(make_base(s, 4, 5), 128), 14, 5);
fn t15(s: ints) -> ints = rec_test(validate_aof(w(make_base(s, 1, 0), 11, 128), 28), 15, 5);

fn run_g1(s: ints) -> ints =
  t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))))));

// Group 2: Directory bounds, valid chunks, chunk_id ASCII (tests 16..29)
fn t16(s: ints) -> ints = rec_test(validate_aof(make_base(s, 1, 0), 27), 16, 6);
fn t17(s: ints) -> ints = rec_test(validate_aof(make_base(s, 2, 0), 43), 17, 6);
fn t18(s: ints) -> ints = rec_test(validate_aof(make_base(s, 64, 0), 1035), 18, 6);
fn t19(s: ints) -> ints = rec_test(validate_aof(put_chunk(make_base(s, 1, 1), 0, 28, 16), 44), 19, 0);
fn t20(s: ints) -> ints =
  let a = put_chunk(make_base(s, 2, 2), 0, 44, 16) in
  let b = put_id_area(put_le32(put_le32(a, 36, 60), 40, 20), 28) in
  rec_test(validate_aof(b, 80), 20, 0);
fn t21(s: ints) -> ints =
  let a = put_chunk(make_base(s, 4, 1), 0, 76, 32) in
  rec_test(validate_aof(a, 128), 21, 0);
fn t22(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 12, 31) in
  rec_test(validate_aof(a, 44), 22, 7);
fn t23(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 19, 127) in
  rec_test(validate_aof(a, 44), 23, 7);
fn t24(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 15, 0) in
  rec_test(validate_aof(a, 44), 24, 7);
fn t25(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 14, 200) in
  rec_test(validate_aof(a, 44), 25, 7);
fn t26(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 12, 32) in
  rec_test(validate_aof(a, 44), 26, 0);
fn t27(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 19, 126) in
  rec_test(validate_aof(a, 44), 27, 0);
fn t28(s: ints) -> ints =
  let a = put_chunk(make_base(s, 2, 2), 0, 44, 16) in
  let b = w(put_id_area(put_le32(put_le32(a, 36, 60), 40, 20), 28), 30, 10) in
  rec_test(validate_aof(b, 80), 28, 7);
fn t29(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 2, 1), 0, 44, 16), 30, 0) in
  rec_test(validate_aof(a, 60), 29, 0);

fn run_g2(s: ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s))))))))))))));

// Group 3: Chunk offset/size bounds, overflow, overlap, parsed fields (tests 30..43)
fn t30(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 23, 128) in
  rec_test(validate_aof(a, 44), 30, 8);
fn t31(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 27, 128) in
  rec_test(validate_aof(a, 44), 31, 8);
fn t32(s: ints) -> ints =
  let a = w(put_chunk(make_base(s, 1, 1), 0, 28, 16), 27, 255) in
  rec_test(validate_aof(a, 44), 32, 8);
fn t33(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 27, 16) in
  rec_test(validate_aof(a, 64), 33, 9);
fn t34(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 12, 16) in
  rec_test(validate_aof(a, 64), 34, 9);
fn t35(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 0, 16) in
  rec_test(validate_aof(a, 64), 35, 9);
fn t36(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 65, 0) in
  rec_test(validate_aof(a, 64), 36, 10);
fn t37(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 28, 37) in
  rec_test(validate_aof(a, 64), 37, 10);
fn t38(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 28, 100) in
  rec_test(validate_aof(a, 64), 38, 10);
fn t39(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 28, 0) in
  rec_test(validate_aof(a, 28), 39, 0);
fn t40(s: ints) -> ints =
  let a = put_chunk(make_base(s, 1, 1), 0, 64, 0) in
  rec_test(validate_aof(a, 64), 40, 0);
fn t41(s: ints) -> ints =
  let a = put_chunk(make_base(s, 2, 2), 0, 44, 16) in
  let b = put_id_area(put_le32(put_le32(a, 36, 60), 40, 21), 28) in
  rec_test(validate_aof(b, 80), 41, 10);
fn t42(s: ints) -> ints =
  let a = put_chunk(make_base(s, 2, 2), 0, 44, 16) in
  let b = put_id_area(put_le32(put_le32(a, 36, 43), 40, 4), 28) in
  rec_test(validate_aof(b, 80), 42, 9);
fn t43(s: ints) -> ints =
  let a = put_chunk(make_base(s, 2, 2), 0, 44, 16) in
  let b = put_id_area(put_le32(put_le32(a, 36, 60), 40, 20), 28) in
  let c = validate_aof(b, 80) in
  let ok = (r(c, 1509) == 0 && r(c, 1500) == 1 && r(c, 1501) == 2 && r(c, 1502) == 2 && r(c, 1503) == 44) ? 1 : 0 in
  let s1 = w(c, 7043, ok) in
  w(s1, 7143, r(c, 1509));

fn run_g3(s: ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn tally_cb(s: ints, i: int, _p: int) -> ints =
  let p = r(s, 7000 + i) in
  let cur_pass = r(s, 1498) in
  let cur_first = r(s, 1499) in
  let next_first = (p == 0 && cur_first == -1) ? i : cur_first in
  let s1 = w(s, 1498, cur_pass + p) in
  w(s1, 1499, next_first);

fn main(s: ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  let s4 = w(s3, 1498, 0) in
  let s5 = w(s4, 1499, -1) in
  let s6 = iterate(tally_cb, 44, s5, 0) in
  let passed = r(s6, 1498) in
  let first_fail = r(s6, 1499) in
  let overall = (passed == 44) ? 1 : 0 in
  let s7 = w(s6, 7936, overall) in
  let s8 = w(s7, 7937, passed) in
  let s9 = w(s8, 7938, 44) in
  let s10 = w(s9, 7939, first_fail) in
  let s11 = w(s10, 7940, 16) in
  let s12 = w(s11, 7941, 14) in
  let s13 = w(s12, 7942, 14) in
  w(s13, 7943, 1095714353);
