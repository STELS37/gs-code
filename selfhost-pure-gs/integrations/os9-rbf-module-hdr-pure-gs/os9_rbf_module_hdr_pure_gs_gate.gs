// Microware OS-9 6809 executable module header (0x87CD) & XOR parity validator
// Pure GS zero-libc ELF64 (strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn clr_cb(s: ints, i: int, _p: int) -> ints = w(s, i, 0);
fn clear_buf(s: ints) -> ints = iterate(clr_cb, 256, s, 0);

fn read_be16(s: ints, off: int) -> int =
  (r(s, off) << 8) | r(s, off + 1);

fn check_byte_cb(s: ints, i: int, _p: int) -> ints =
  let v = r(s, i) in
  let bad = (v < 0 || v > 255) ? 1 : 0 in
  let cur = r(s, 490) in
  w(s, 490, cur + bad);

fn xor_hdr_cb(s: ints, i: int, _p: int) -> ints =
  let acc = r(s, 491) in
  let v = r(s, i) & 255 in
  w(s, 491, acc ^ v);

fn scan_name_cb(s: ints, i: int, _p: int) -> ints =
  let done = r(s, 495) in
  let err = r(s, 494) in
  let nlen = r(s, 496) in
  let noff = r(s, 492) in
  let msize = r(s, 493) in
  let pos = noff + i in
  let in_bounds = (pos < msize && pos >= 0 && pos < 256) ? 1 : 0 in
  let safe_pos = (in_bounds == 1) ? pos : 0 in
  let ch = r(s, safe_pos) in
  let hi = (ch & 128) != 0 ? 1 : 0 in
  let lo = ch & 127 in
  let print_lo = (lo >= 32 && lo <= 126) ? 1 : 0 in
  let next_err =
    (done == 1 || err != 0) ? err :
    (in_bounds == 0) ? 9 :
    (print_lo == 0) ? 10 :
    0 in
  let next_done = (done == 1 || err != 0) ? done : ((in_bounds == 1 && hi == 1 && print_lo == 1) ? 1 : 0) in
  let next_len = (done == 1 || err != 0 || in_bounds == 0 || print_lo == 0) ? nlen : (nlen + 1) in
  let s1 = w(s, 494, next_err) in
  let s2 = w(s1, 495, next_done) in
  w(s2, 496, next_len);

fn validate_os9(s: ints, buf_len: int) -> ints =
  let s1 = w(s, 490, 0) in
  let s2 = w(s1, 491, 0) in
  let s3 = iterate(check_byte_cb, 256, s2, 0) in
  let bad_bytes = r(s3, 490) in
  let s4 = iterate(xor_hdr_cb, 9, s3, 0) in
  let pxor = r(s4, 491) in
  let sync = read_be16(s4, 0) in
  let msize = read_be16(s4, 2) in
  let noff = read_be16(s4, 4) in
  let tlang = r(s4, 6) in
  let arev = r(s4, 7) in
  let hpar = r(s4, 8) in
  let ok_bounds = (buf_len >= 9 && bad_bytes == 0 && sync == 34765 && msize >= 13 && msize <= buf_len && noff >= 9 && noff < msize && pxor == 255) ? 1 : 0 in
  let s5 = w(s4, 492, (ok_bounds == 1) ? noff : 9) in
  let s6 = w(s5, 493, (ok_bounds == 1) ? msize : 13) in
  let s7 = w(s6, 494, 0) in
  let s8 = w(s7, 495, 0) in
  let s9 = w(s8, 496, 0) in
  let s10 = iterate(scan_name_cb, 64, s9, 0) in
  let name_err = r(s10, 494) in
  let name_done = r(s10, 495) in
  let name_len = r(s10, 496) in
  let final_name_err = (name_err != 0) ? name_err : ((name_done == 0) ? 9 : 0) in
  let err =
    (buf_len < 9) ? 1 :
    (bad_bytes > 0) ? 2 :
    (sync != 34765) ? 3 :
    (msize < 13) ? 4 :
    (msize > buf_len) ? 5 :
    (noff < 9) ? 6 :
    (noff >= msize) ? 7 :
    (pxor != 255) ? 8 :
    final_name_err in
  let s11 = w(s10, 500, sync) in
  let s12 = w(s11, 501, msize) in
  let s13 = w(s12, 502, noff) in
  let s14 = w(s13, 503, tlang) in
  let s15 = w(s14, 504, arev) in
  let s16 = w(s15, 505, hpar) in
  let s17 = w(s16, 506, pxor) in
  let s18 = w(s17, 507, name_len) in
  let s19 = w(s18, 508, (err == 0) ? 1 : 0) in
  w(s19, 509, err);

fn put_be16(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, (v >> 8) & 255) in
  w(s1, off + 1, v & 255);

fn fix_parity(s: ints) -> ints =
  let s1 = w(s, 491, 0) in
  let s2 = iterate(xor_hdr_cb, 8, s1, 0) in
  let p = r(s2, 491) ^ 255 in
  w(s2, 8, p);

fn make_base(s: ints, msize: int, noff: int, tlang: int, arev: int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = put_be16(s1, 0, 34765) in
  let s3 = put_be16(s2, 2, msize) in
  let s4 = put_be16(s3, 4, noff) in
  let s5 = w(s4, 6, tlang) in
  let s6 = w(s5, 7, arev) in
  let s7 = fix_parity(s6) in
  let s8 = w(s7, 9, 84) in
  let s9 = w(s8, 10, 69) in
  let s10 = w(s9, 11, 83) in
  w(s10, 12, 212);

fn rec_test(s: ints, tid: int, exp: int) -> ints =
  let got = r(s, 509) in
  let ok = (got == exp) ? 1 : 0 in
  let s1 = w(s, 7000 + tid, ok) in
  w(s1, 7100 + tid, got);

// Group 1: Framing, byte range, sync, module_size (tests 0..15)
fn t00(s: ints) -> ints = rec_test(validate_os9(make_base(s, 13, 9, 17, 129), 13), 0, 0);
fn t01(s: ints) -> ints = rec_test(validate_os9(make_base(s, 32, 9, 17, 129), 32), 1, 0);
fn t02(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 9, 193, 128), 32), 2, 0);
fn t03(s: ints) -> ints = rec_test(validate_os9(make_base(s, 255, 9, 17, 1), 255), 3, 0);
fn t04(s: ints) -> ints = rec_test(validate_os9(make_base(s, 13, 9, 17, 129), 8), 4, 1);
fn t05(s: ints) -> ints = rec_test(validate_os9(make_base(s, 13, 9, 17, 129), 0), 5, 1);
fn t06(s: ints) -> ints = rec_test(validate_os9(w(make_base(s, 13, 9, 17, 129), 10, 256), 13), 6, 2);
fn t07(s: ints) -> ints = rec_test(validate_os9(w(make_base(s, 13, 9, 17, 129), 11, -1), 13), 7, 2);
fn t08(s: ints) -> ints = rec_test(validate_os9(w(make_base(s, 13, 9, 17, 129), 0, 134), 13), 8, 3);
fn t09(s: ints) -> ints = rec_test(validate_os9(w(make_base(s, 13, 9, 17, 129), 1, 204), 13), 9, 3);
fn t10(s: ints) -> ints = rec_test(validate_os9(put_be16(make_base(s, 13, 9, 17, 129), 0, 0), 13), 10, 3);
fn t11(s: ints) -> ints = rec_test(validate_os9(put_be16(make_base(s, 13, 9, 17, 129), 0, 52615), 13), 11, 3);
fn t12(s: ints) -> ints = rec_test(validate_os9(make_base(s, 12, 9, 17, 129), 16), 12, 4);
fn t13(s: ints) -> ints = rec_test(validate_os9(make_base(s, 0, 9, 17, 129), 16), 13, 4);
fn t14(s: ints) -> ints = rec_test(validate_os9(make_base(s, 14, 9, 17, 129), 13), 14, 5);
fn t15(s: ints) -> ints = rec_test(validate_os9(make_base(s, 200, 9, 17, 129), 64), 15, 5);

fn run_g1(s: ints) -> ints =
  t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))))));

// Group 2: name_offset & XOR header parity (tests 16..29)
fn t16(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 8, 17, 129), 16), 16, 6);
fn t17(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 0, 17, 129), 16), 17, 6);
fn t18(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 16, 17, 129), 16), 18, 7);
fn t19(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 20, 17, 129), 16), 19, 7);
fn t20(s: ints) -> ints =
  let a = w(make_base(s, 16, 12, 17, 129), 12, 193) in
  rec_test(validate_os9(a, 16), 20, 0);
fn t21(s: ints) -> ints =
  let a = make_base(s, 16, 9, 17, 129) in
  let b = w(a, 8, r(a, 8) ^ 1) in
  rec_test(validate_os9(b, 16), 21, 8);
fn t22(s: ints) -> ints =
  let a = make_base(s, 16, 9, 17, 129) in
  let b = w(a, 6, r(a, 6) ^ 16) in
  rec_test(validate_os9(b, 16), 22, 8);
fn t23(s: ints) -> ints =
  let a = make_base(s, 16, 9, 17, 129) in
  let b = w(a, 7, r(a, 7) ^ 128) in
  rec_test(validate_os9(b, 16), 23, 8);
fn t24(s: ints) -> ints =
  let a = make_base(s, 16, 9, 17, 129) in
  let b = w(a, 8, r(a, 8) ^ 255) in
  rec_test(validate_os9(b, 16), 24, 8);
fn t25(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 9, 0, 0), 16), 25, 0);
fn t26(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 9, 255, 255), 16), 26, 0);
fn t27(s: ints) -> ints = rec_test(validate_os9(make_base(s, 16, 9, 34, 130), 16), 27, 0);
fn t28(s: ints) -> ints =
  let a = make_base(s, 16, 9, 17, 129) in
  let b = fix_parity(w(a, 5, 20)) in
  rec_test(validate_os9(b, 16), 28, 7);
fn t29(s: ints) -> ints =
  let a = w(make_base(s, 20, 15, 17, 129), 15, 193) in
  rec_test(validate_os9(a, 20), 29, 0);

fn run_g2(s: ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s))))))))))))));

// Group 3: ASCII module name & parsed outputs (tests 30..43)
fn t30(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 9, 193) in
  rec_test(validate_os9(a, 13), 30, 0);
fn t31(s: ints) -> ints =
  let a = w(w(make_base(s, 13, 9, 17, 129), 9, 32), 10, 254) in
  rec_test(validate_os9(a, 13), 31, 0);
fn t32(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 9, 31) in
  rec_test(validate_os9(a, 13), 32, 10);
fn t33(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 10, 0) in
  rec_test(validate_os9(a, 13), 33, 10);
fn t34(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 11, 127) in
  rec_test(validate_os9(a, 13), 34, 10);
fn t35(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 9, 128) in
  rec_test(validate_os9(a, 13), 35, 10);
fn t36(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 9, 255) in
  rec_test(validate_os9(a, 13), 36, 10);
fn t37(s: ints) -> ints =
  let a = w(make_base(s, 13, 9, 17, 129), 12, 84) in
  rec_test(validate_os9(a, 13), 37, 9);
fn t38(s: ints) -> ints =
  let a = w(w(make_base(s, 14, 10, 17, 129), 12, 84), 13, 88) in
  rec_test(validate_os9(a, 14), 38, 9);
fn t39(s: ints) -> ints =
  let a = w(w(make_base(s, 16, 10, 17, 129), 10, 65), 11, 194) in
  let b = w(w(a, 12, 0), 13, 0) in
  rec_test(validate_os9(b, 16), 39, 0);
fn t40(s: ints) -> ints =
  let a = make_base(s, 13, 9, 17, 129) in
  let b = w(w(w(a, 9, 82), 10, 66), 11, 198) in
  rec_test(validate_os9(b, 13), 40, 0);
fn t41(s: ints) -> ints =
  let a = make_base(s, 24, 9, 17, 129) in
  let b = w(w(a, 12, 84), 13, 212) in
  rec_test(validate_os9(b, 24), 41, 0);
fn t42(s: ints) -> ints =
  let a = make_base(s, 13, 9, 17, 129) in
  let b = validate_os9(a, 13) in
  let ok = (r(b, 509) == 0 && r(b, 500) == 34765 && r(b, 501) == 13 && r(b, 502) == 9 && r(b, 506) == 255 && r(b, 507) == 4) ? 1 : 0 in
  let s1 = w(b, 7042, ok) in
  w(s1, 7142, r(b, 509));
fn t43(s: ints) -> ints =
  let a = w(w(make_base(s, 16, 9, 17, 129), 9, 160), 10, 126) in
  rec_test(validate_os9(a, 16), 43, 0);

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
  w(s13, 7943, 1330854221);
