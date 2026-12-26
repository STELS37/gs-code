// IBM AIX XCOFF32 (0x01DF) 20-byte file header + 72-byte auxiliary optional header validator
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
  let blen = r(s, 490) in
  let v = r(s, i) in
  let bad = (i < blen && (v < 0 || v > 255)) ? 1 : 0 in
  let cur = r(s, 491) in
  w(s, 491, cur + bad);

fn in_scn(v: int, n: int) -> int =
  (v >= 1 && v <= n) ? 1 : 0;

fn validate_xcoff32(s: ints, buf_len: int) -> ints =
  let safe_blen = (buf_len >= 0 && buf_len <= 256) ? buf_len : 256 in
  let s1 = w(s, 490, safe_blen) in
  let s2 = w(s1, 491, 0) in
  let s3 = iterate(check_byte_cb, 256, s2, 0) in
  let bad_bytes = r(s3, 491) in
  let fmagic = read_be16(s3, 0) in
  let fnscns = read_be16(s3, 2) in
  let sym_hi = r(s3, 8) in
  let fsymptr = read_be32_pos(s3, 8) in
  let nsym_hi = r(s3, 12) in
  let fnsyms = read_be32_pos(s3, 12) in
  let fopthdr = read_be16(s3, 16) in
  let fflags = read_be16(s3, 18) in
  let sym_min = 20 + fopthdr + (fnscns * 40) in
  let has_opt = (fopthdr == 72) ? 1 : 0 in
  let opt_ok_len = (has_opt == 1 && buf_len >= 92) ? 1 : 0 in
  let omflag = (opt_ok_len == 1) ? read_be16(s3, 20) : 0 in
  let ovstamp = (opt_ok_len == 1) ? read_be16(s3, 22) : 0 in
  let ts_hi = (opt_ok_len == 1) ? r(s3, 24) : 0 in
  let ds_hi = (opt_ok_len == 1) ? r(s3, 28) : 0 in
  let bs_hi = (opt_ok_len == 1) ? r(s3, 32) : 0 in
  let snent = (opt_ok_len == 1) ? read_be16(s3, 62) : 0 in
  let sntxt = (opt_ok_len == 1) ? read_be16(s3, 64) : 0 in
  let sndat = (opt_ok_len == 1) ? read_be16(s3, 66) : 0 in
  let bad_sn = (opt_ok_len == 1 && (in_scn(snent, fnscns) == 0 || in_scn(sntxt, fnscns) == 0 || in_scn(sndat, fnscns) == 0)) ? 1 : 0 in
  let err =
    (buf_len < 20) ? 1 :
    (bad_bytes > 0) ? 2 :
    (fmagic != 479) ? 3 :
    (fnscns < 1 || fnscns > 64) ? 4 :
    (fopthdr != 0 && fopthdr != 72) ? 5 :
    (sym_hi >= 128) ? 6 :
    (nsym_hi >= 128) ? 7 :
    (fsymptr == 0 && fnsyms != 0) ? 8 :
    (fsymptr != 0 && (fsymptr < sym_min || fsymptr > buf_len)) ? 9 :
    (has_opt == 1 && buf_len < 92) ? 10 :
    (has_opt == 1 && omflag != 267) ? 11 :
    (has_opt == 1 && ovstamp < 1) ? 12 :
    (has_opt == 1 && (ts_hi >= 128 || ds_hi >= 128 || bs_hi >= 128)) ? 13 :
    (has_opt == 1 && bad_sn == 1) ? 14 :
    0 in
  let s4 = w(s3, 500, fmagic) in
  let s5 = w(s4, 501, fnscns) in
  let s6 = w(s5, 502, fsymptr) in
  let s7 = w(s6, 503, fnsyms) in
  let s8 = w(s7, 504, fopthdr) in
  let s9 = w(s8, 505, fflags) in
  let s10 = w(s9, 506, omflag) in
  let s11 = w(s10, 507, ovstamp) in
  let s12 = w(s11, 508, (err == 0) ? 1 : 0) in
  w(s12, 509, err);

fn put_be16(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, (v >> 8) & 255) in
  w(s1, off + 1, v & 255);

fn put_be32(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, (v >> 24) & 255) in
  let s2 = w(s1, off + 1, (v >> 16) & 255) in
  let s3 = w(s2, off + 2, (v >> 8) & 255) in
  w(s3, off + 3, v & 255);

fn make_fhdr(s: ints, nscns: int, symptr: int, nsyms: int, opthdr: int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = put_be16(s1, 0, 479) in
  let s3 = put_be16(s2, 2, nscns) in
  let s4 = put_be32(s3, 4, 0) in
  let s5 = put_be32(s4, 8, symptr) in
  let s6 = put_be32(s5, 12, nsyms) in
  let s7 = put_be16(s6, 16, opthdr) in
  put_be16(s7, 18, 258);

fn add_opt(s: ints, mflag: int, vstamp: int, sn: int) -> ints =
  let s1 = put_be16(s, 20, mflag) in
  let s2 = put_be16(s1, 22, vstamp) in
  let s3 = put_be32(s2, 24, 4096) in
  let s4 = put_be32(s3, 28, 1024) in
  let s5 = put_be32(s4, 32, 512) in
  let s6 = put_be16(s5, 62, sn) in
  let s7 = put_be16(s6, 64, sn) in
  put_be16(s7, 66, sn);

fn rec_test(s: ints, tid: int, exp: int) -> ints =
  let got = r(s, 509) in
  let ok = (got == exp) ? 1 : 0 in
  let s1 = w(s, 7000 + tid, ok) in
  w(s1, 7100 + tid, got);

// Group 1: File header framing, magic, nscns, opthdr (tests 0..15)
fn t00(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 0, 0), 20), 0, 0);
fn t01(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 3, 0, 0, 0), 20), 1, 0);
fn t02(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 64, 0, 0, 0), 20), 2, 0);
fn t03(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 0, 0), 19), 3, 1);
fn t04(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 0, 0), 0), 4, 1);
fn t05(s: ints) -> ints = rec_test(validate_xcoff32(w(make_fhdr(s, 1, 0, 0, 0), 5, 256), 20), 5, 2);
fn t06(s: ints) -> ints = rec_test(validate_xcoff32(w(make_fhdr(s, 1, 0, 0, 0), 6, -1), 20), 6, 2);
fn t07(s: ints) -> ints = rec_test(validate_xcoff32(put_be16(make_fhdr(s, 1, 0, 0, 0), 0, 480), 20), 7, 3);
fn t08(s: ints) -> ints = rec_test(validate_xcoff32(put_be16(make_fhdr(s, 1, 0, 0, 0), 0, 0), 20), 8, 3);
fn t09(s: ints) -> ints = rec_test(validate_xcoff32(put_be16(make_fhdr(s, 1, 0, 0, 0), 0, 503), 20), 9, 3);
fn t10(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 0, 0, 0, 0), 20), 10, 4);
fn t11(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 65, 0, 0, 0), 20), 11, 4);
fn t12(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 100, 0, 0, 0), 20), 12, 4);
fn t13(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 0, 1), 20), 13, 5);
fn t14(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 0, 28), 92), 14, 5);
fn t15(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 0, 73), 92), 15, 5);

fn run_g1(s: ints) -> ints =
  t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))))));

// Group 2: symptr, nsyms & overflow (tests 16..29)
fn t16(s: ints) -> ints = rec_test(validate_xcoff32(w(make_fhdr(s, 1, 0, 0, 0), 8, 128), 20), 16, 6);
fn t17(s: ints) -> ints = rec_test(validate_xcoff32(w(make_fhdr(s, 1, 0, 0, 0), 8, 255), 20), 17, 6);
fn t18(s: ints) -> ints = rec_test(validate_xcoff32(w(make_fhdr(s, 1, 0, 0, 0), 12, 128), 20), 18, 7);
fn t19(s: ints) -> ints = rec_test(validate_xcoff32(w(make_fhdr(s, 1, 0, 0, 0), 12, 200), 20), 19, 7);
fn t20(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 1, 0), 64), 20, 8);
fn t21(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 0, 10, 0), 64), 21, 8);
fn t22(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 59, 1, 0), 128), 22, 9);
fn t23(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 60, 1, 0), 128), 23, 0);
fn t24(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 128, 2, 0), 128), 24, 0);
fn t25(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 1, 129, 2, 0), 128), 25, 9);
fn t26(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 2, 99, 1, 0), 128), 26, 9);
fn t27(s: ints) -> ints = rec_test(validate_xcoff32(make_fhdr(s, 2, 100, 1, 0), 128), 27, 0);
fn t28(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 131, 1, 72), 267, 1, 1), 160), 28, 9);
fn t29(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 132, 1, 72), 267, 1, 1), 160), 29, 0);

fn run_g2(s: ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s))))))))))))));

// Group 3: Auxiliary optional header & parsed fields (tests 30..43)
fn t30(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 1, 1), 92), 30, 0);
fn t31(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 1, 1), 91), 31, 10);
fn t32(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 1, 1), 20), 32, 10);
fn t33(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 268, 1, 1), 92), 33, 11);
fn t34(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 0, 1, 1), 92), 34, 11);
fn t35(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 0, 1), 92), 35, 12);
fn t36(s: ints) -> ints = rec_test(validate_xcoff32(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 2, 1), 92), 36, 0);
fn t37(s: ints) -> ints = rec_test(validate_xcoff32(w(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 1, 1), 24, 128), 92), 37, 13);
fn t38(s: ints) -> ints = rec_test(validate_xcoff32(w(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 1, 1), 28, 128), 92), 38, 13);
fn t39(s: ints) -> ints = rec_test(validate_xcoff32(w(add_opt(make_fhdr(s, 1, 0, 0, 72), 267, 1, 1), 32, 128), 92), 39, 13);
fn t40(s: ints) -> ints = rec_test(validate_xcoff32(put_be16(add_opt(make_fhdr(s, 2, 0, 0, 72), 267, 1, 1), 62, 0), 92), 40, 14);
fn t41(s: ints) -> ints = rec_test(validate_xcoff32(put_be16(add_opt(make_fhdr(s, 2, 0, 0, 72), 267, 1, 1), 64, 3), 92), 41, 14);
fn t42(s: ints) -> ints = rec_test(validate_xcoff32(put_be16(add_opt(make_fhdr(s, 2, 0, 0, 72), 267, 1, 1), 66, 5), 92), 42, 14);
fn t43(s: ints) -> ints =
  let a = add_opt(make_fhdr(s, 3, 212, 5, 72), 267, 1, 2) in
  let b = validate_xcoff32(a, 240) in
  let ok = (r(b, 509) == 0 && r(b, 500) == 479 && r(b, 501) == 3 && r(b, 502) == 212 && r(b, 503) == 5 && r(b, 504) == 72 && r(b, 506) == 267) ? 1 : 0 in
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
  w(s13, 7943, 1480806195);
