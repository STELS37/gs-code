// Sinclair QL QDOS 64-byte file header + optional 8-byte "XTcc" dataspace trailer validator
// Pure GS zero-libc ELF64 (strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn clr_cb(s: ints, i: int, _p: int) -> ints = w(s, i, 0);
fn clear_buf(s: ints) -> ints = iterate(clr_cb, 256, s, 0);

fn read_be16(s: ints, off: int) -> int =
  (r(s, off) << 8) | r(s, off + 1);

fn read_be32_pos(s: ints, off: int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  ((b0 & 127) << 24) | (b1 << 16) | (b2 << 8) | b3;

fn check_byte_cb(s: ints, i: int, _p: int) -> ints =
  let v = r(s, i) in
  let bad = (v < 0 || v > 255) ? 1 : 0 in
  let cur = r(s, 490) in
  w(s, 490, cur + bad);

fn check_name_cb(s: ints, i: int, _p: int) -> ints =
  let nlen = r(s, 491) in
  let active = (i < nlen) ? 1 : 0 in
  let ch = r(s, 16 + i) in
  let bad = (active == 1 && (ch < 32 || ch > 126)) ? 1 : 0 in
  let cur = r(s, 492) in
  w(s, 492, cur + bad);

fn is_valid_type(t: int) -> int =
  (t == 0 || t == 1 || t == 2 || t == 255) ? 1 : 0;

fn is_xtcc_magic(s: ints, off: int) -> int =
  (r(s, off) == 88 && r(s, off + 1) == 84 && r(s, off + 2) == 99 && r(s, off + 3) == 99) ? 1 : 0;

fn validate_qdos(s: ints, buf_len: int) -> ints =
  let s1 = w(s, 490, 0) in
  let s2 = w(s1, 492, 0) in
  let s3 = iterate(check_byte_cb, 256, s2, 0) in
  let bad_bytes = r(s3, 490) in
  let b0 = r(s3, 0) in
  let flen = read_be32_pos(s3, 0) in
  let facc = r(s3, 4) in
  let ftype = r(s3, 5) in
  let b6 = r(s3, 6) in
  let dspace = read_be32_pos(s3, 6) in
  let einfo = read_be32_pos(s3, 10) in
  let nlen = read_be16(s3, 14) in
  let s4 = w(s3, 491, nlen) in
  let s5 = iterate(check_name_cb, 36, s4, 0) in
  let bad_name = r(s5, 492) in
  let has_extra = (buf_len > flen) ? 1 : 0 in
  let is_len_xtcc = (buf_len == (flen + 8)) ? 1 : 0 in
  let xt_ok_pos = (buf_len >= 72 && b0 < 128 && flen >= 64 && flen <= 248) ? 1 : 0 in
  let safe_flen = (xt_ok_pos == 1) ? flen : 0 in
  let xt_magic = (is_len_xtcc == 1 && xt_ok_pos == 1) ? is_xtcc_magic(s5, safe_flen) : 0 in
  let xt_b0 = (xt_magic == 1) ? r(s5, safe_flen + 4) : 0 in
  let xt_ds = (xt_magic == 1) ? read_be32_pos(s5, safe_flen + 4) : 0 in
  let err =
    (buf_len < 64) ? 1 :
    (bad_bytes > 0) ? 2 :
    (b0 >= 128) ? 3 :
    (flen < 64) ? 4 :
    (flen > buf_len) ? 5 :
    (facc != 0) ? 6 :
    (is_valid_type(ftype) == 0) ? 7 :
    (b6 >= 128) ? 8 :
    (nlen < 1 || nlen > 36) ? 9 :
    (bad_name > 0) ? 10 :
    (has_extra == 1 && is_len_xtcc == 0) ? 13 :
    (is_len_xtcc == 1 && xt_magic == 0) ? 13 :
    (xt_magic == 1 && ftype != 1) ? 14 :
    (xt_magic == 1 && xt_b0 >= 128) ? 11 :
    (xt_magic == 1 && xt_ds != dspace) ? 12 :
    0 in
  let s6 = w(s5, 500, flen) in
  let s7 = w(s6, 501, facc) in
  let s8 = w(s7, 502, ftype) in
  let s9 = w(s8, 503, dspace) in
  let s10 = w(s9, 504, einfo) in
  let s11 = w(s10, 505, nlen) in
  let s12 = w(s11, 506, xt_magic) in
  let s13 = w(s12, 507, xt_ds) in
  let s14 = w(s13, 508, (xt_magic == 0 || xt_ds == dspace) ? 1 : 0) in
  w(s14, 509, err);

fn fill_name_cb(s: ints, i: int, _p: int) -> ints =
  w(s, 16 + i, 65 + (i & 15));

fn put_be32(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, (v >> 24) & 255) in
  let s2 = w(s1, off + 1, (v >> 16) & 255) in
  let s3 = w(s2, off + 2, (v >> 8) & 255) in
  w(s3, off + 3, v & 255);

fn put_be16(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, (v >> 8) & 255) in
  w(s1, off + 1, v & 255);

fn put_xtcc(s: ints, off: int, ds: int) -> ints =
  let s1 = w(s, off, 88) in
  let s2 = w(s1, off + 1, 84) in
  let s3 = w(s2, off + 2, 99) in
  let s4 = w(s3, off + 3, 99) in
  put_be32(s4, off + 4, ds);

fn make_base(s: ints, flen: int, ftype: int, dspace: int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = put_be32(s1, 0, flen) in
  let s3 = w(s2, 4, 0) in
  let s4 = w(s3, 5, ftype) in
  let s5 = put_be32(s4, 6, dspace) in
  let s6 = put_be32(s5, 10, 0) in
  let s7 = put_be16(s6, 14, 4) in
  let s8 = w(s7, 16, 84) in
  let s9 = w(s8, 17, 69) in
  let s10 = w(s9, 18, 83) in
  w(s10, 19, 84);

fn rec_test(s: ints, tid: int, exp: int) -> ints =
  let got = r(s, 509) in
  let ok = (got == exp) ? 1 : 0 in
  let s1 = w(s, 7000 + tid, ok) in
  w(s1, 7100 + tid, got);

// Group 1: Framing, file_len, file_access, file_type (tests 0..15)
fn t00(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 0, 0), 64), 0, 0);
fn t01(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 1, 4096), 64), 1, 0);
fn t02(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 2, 0), 64), 2, 0);
fn t03(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 255, 0), 64), 3, 0);
fn t04(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 0, 0), 63), 4, 1);
fn t05(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 0, 0), 0), 5, 1);
fn t06(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 10, 256), 64), 6, 2);
fn t07(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 11, -1), 64), 7, 2);
fn t08(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 0, 128), 64), 8, 3);
fn t09(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 0, 255), 64), 9, 3);
fn t10(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 63, 0, 0), 64), 10, 4);
fn t11(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 0, 0, 0), 64), 11, 4);
fn t12(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 100, 0, 0), 64), 12, 5);
fn t13(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 4, 1), 64), 13, 6);
fn t14(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 3, 0), 64), 14, 7);
fn t15(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 254, 0), 64), 15, 7);

fn run_g1(s: ints) -> ints =
  t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))))));

// Group 2: data_space, name_len, filename ASCII (tests 16..29)
fn t16(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 1, 0), 6, 128), 64), 16, 8);
fn t17(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 1, 0), 6, 200), 64), 17, 8);
fn t18(s: ints) -> ints = rec_test(validate_qdos(put_be16(make_base(s, 64, 0, 0), 14, 0), 64), 18, 9);
fn t19(s: ints) -> ints = rec_test(validate_qdos(put_be16(make_base(s, 64, 0, 0), 14, 37), 64), 19, 9);
fn t20(s: ints) -> ints = rec_test(validate_qdos(put_be16(make_base(s, 64, 0, 0), 14, 100), 64), 20, 9);
fn t21(s: ints) -> ints = rec_test(validate_qdos(put_be16(make_base(s, 64, 0, 0), 14, 1), 64), 21, 0);
fn t22(s: ints) -> ints =
  let a = iterate(fill_name_cb, 36, put_be16(make_base(s, 64, 0, 0), 14, 36), 0) in
  rec_test(validate_qdos(a, 64), 22, 0);
fn t23(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 16, 31), 64), 23, 10);
fn t24(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 19, 127), 64), 24, 10);
fn t25(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 17, 0), 64), 25, 10);
fn t26(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 18, 32), 64), 26, 0);
fn t27(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 18, 126), 64), 27, 0);
fn t28(s: ints) -> ints = rec_test(validate_qdos(w(make_base(s, 64, 0, 0), 20, 5), 64), 28, 0);
fn t29(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 128, 1, 65536), 128), 29, 0);

fn run_g2(s: ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s))))))))))))));

// Group 3: XTcc trailer & bounds (tests 30..43)
fn t30(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 1, 4096), 64, 4096), 72), 30, 0);
fn t31(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 1, 0), 64, 0), 72), 31, 0);
fn t32(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 96, 1, 8192), 96, 8192), 104), 32, 0);
fn t33(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 1, 4096), 64, 2048), 72), 33, 12);
fn t34(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 1, 4096), 64, 4097), 72), 34, 12);
fn t35(s: ints) -> ints = rec_test(validate_qdos(w(put_xtcc(make_base(s, 64, 1, 4096), 64, 4096), 68, 128), 72), 35, 11);
fn t36(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 0, 0), 64, 0), 72), 36, 14);
fn t37(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 2, 0), 64, 0), 72), 37, 14);
fn t38(s: ints) -> ints = rec_test(validate_qdos(put_xtcc(make_base(s, 64, 255, 0), 64, 0), 72), 38, 14);
fn t39(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 1, 4096), 65), 39, 13);
fn t40(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 1, 4096), 71), 40, 13);
fn t41(s: ints) -> ints = rec_test(validate_qdos(make_base(s, 64, 1, 4096), 73), 41, 13);
fn t42(s: ints) -> ints = rec_test(validate_qdos(w(put_xtcc(make_base(s, 64, 1, 4096), 64, 4096), 64, 89), 72), 42, 13);
fn t43(s: ints) -> ints =
  let a = put_xtcc(make_base(s, 120, 1, 16384), 120, 16384) in
  let b = validate_qdos(a, 128) in
  let ok = (r(b, 509) == 0 && r(b, 506) == 1 && r(b, 507) == 16384 && r(b, 508) == 1) ? 1 : 0 in
  let s1 = w(b, 7043, ok) in
  w(s1, 7143, r(b, 509));

fn run_g3(s: ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn tally_cb(s: ints, i: int, _p: int) -> ints =
  let p = r(s, 7000 + i) in
  let cur_pass = r(s, 495) in
  let cur_first = r(s, 496) in
  let next_first = (p == 0 && cur_first == -1) ? i : cur_first in
  let s1 = w(s, 495, cur_pass + p) in
  w(s1, 496, next_first);

fn main(s: ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  let s4 = w(s3, 495, 0) in
  let s5 = w(s4, 496, -1) in
  let s6 = iterate(tally_cb, 44, s5, 0) in
  let passed = r(s6, 495) in
  let first_fail = r(s6, 496) in
  let overall = (passed == 44) ? 1 : 0 in
  let s7 = w(s6, 7936, overall) in
  let s8 = w(s7, 7937, passed) in
  let s9 = w(s8, 7938, 44) in
  let s10 = w(s9, 7939, first_fail) in
  let s11 = w(s10, 7940, 16) in
  let s12 = w(s11, 7941, 14) in
  let s13 = w(s12, 7942, 14) in
  w(s13, 7943, 1363431251);
