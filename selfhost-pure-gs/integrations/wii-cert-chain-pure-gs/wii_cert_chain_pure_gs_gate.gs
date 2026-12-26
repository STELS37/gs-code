// Pure-GS zero-libc validator for Nintendo Wii (.cert) binary certificate chains.
// Strict linear s:ints, single flat iterate state machine, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=pos, 67=err, 68=cert_cnt, 69=done, 70=phase, 71=cnt, 72=pub_total.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, up to 3584 bytes -> slots 256..3839).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

// Zero only what we need quickly; tests that use larger buffers call write_cert over zeroed slots.
fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 3584, s);

fn sig_len(st:int) -> int = st == 0 ? 572 : (st == 1 ? 316 : 124);
fn pub_len(kt:int) -> int = kt == 0 ? 568 : (kt == 1 ? 312 : 120);

fn write_sig(s:ints, base:int, st:int, iss0:int) -> ints =
  let sig_tot = sig_len(st) in
  let s1 = wb(s, base, 0) in
  let s2 = wb(s1, base + 1, 1) in
  let s3 = wb(s2, base + 2, 0) in
  let s4 = wb(s3, base + 3, st) in
  wb(s4, base + 4 + sig_tot, iss0);

fn write_key(s:ints, kt_off:int, kt:int, ch0:int) -> ints =
  let s1 = wb(s, kt_off, 0) in
  let s2 = wb(s1, kt_off + 1, 0) in
  let s3 = wb(s2, kt_off + 2, 0) in
  let s4 = wb(s3, kt_off + 3, kt) in
  let s5 = wb(s4, kt_off + 4, ch0) in
  let end_off = kt_off + 72 + pub_len(kt) in
  w(s5, 65, end_off);

fn write_cert(s:ints, base:int, st:int, kt:int, iss0:int, ch0:int) -> ints =
  let s1 = write_sig(s, base, st, iss0) in
  write_key(s1, base + 4 + sig_len(st) + 64, kt, ch0);

fn build_one(s:ints, st:int, kt:int) -> ints =
  let s0 = clear_buf(s) in
  write_cert(s0, 0, st, kt, 67, 67); // "C..."

fn build_ecdsa(s:ints) -> ints = build_one(s, 2, 2); // 384 B

fn build_two_ecdsa(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = write_cert(s0, 0, 2, 2, 82, 67) in
  write_cert(s1, 384, 2, 2, 67, 67); // 768 B

fn build_three_wii(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = write_cert(s0, 0, 0, 1, 82, 67) in     // RSA-4096/RSA-2048 = 1024 B
  let s2 = write_cert(s1, 1024, 1, 1, 67, 67) in  // RSA-2048/RSA-2048 = 768 B -> 1792
  write_cert(s2, 1792, 1, 2, 67, 67);             // RSA-2048/ECDSA    = 576 B -> 2368

fn write_ecdsa_step(s:ints, i:int) -> ints =
  let base = i * 384 in
  write_cert(s, base, 2, 2, 67, 67);

fn build_n_ecdsa(s:ints, n:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = iterate(write_ecdsa_step, 9, s0) in
  w(s1, 65, n * 384);

fn is_printable_or_nul(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;

// Error codes:
// 1 = truncation, 2 = bad sig_type, 3 = bad key_type,
// 4 = bad issuer char, 5 = bad child_name char, 6 = >8 certs, 7 = trailing garbage
fn wii_step(s:ints, i:int) -> ints =
  let bl = r(s, 65) in
  let p = r(s, 66) in
  let e = r(s, 67) in
  let cc = r(s, 68) in
  let d = r(s, 69) in
  let ph = r(s, 70) in
  let cnt = r(s, 71) in
  let pt = r(s, 72) in
  let sp = p < bl ? p : 0 in
  let b0 = rb(s, sp) in
  let b1 = rb(s, sp + 1) in
  let b2 = rb(s, sp + 2) in
  let b3 = rb(s, sp + 3) in
  let ok_chr = is_printable_or_nul(b0) in
  let is_p0 = (d == 0 && ph == 0) ? 1 : 0 in
  let is_p1 = (d == 0 && ph == 1) ? 1 : 0 in
  let is_p2 = (d == 0 && ph == 2) ? 1 : 0 in
  let is_p3 = (d == 0 && ph == 3) ? 1 : 0 in
  let sig_tot = b3 == 0 ? 572 : (b3 == 1 ? 316 : 124) in
  let st_ok = (b0 == 0 && b1 == 1 && b2 == 0 && b3 <= 2) ? 1 : 0 in
  let kt_ok = (b0 == 0 && b1 == 0 && b2 == 0 && b3 <= 2) ? 1 : 0 in
  let nxt_pt = b3 == 0 ? 568 : (b3 == 1 ? 312 : 120) in
  let ne =
    is_p0 == 1 ? (
      p == bl ? e :
      p + 4 > bl ? 7 :
      cc >= 8 ? 6 :
      st_ok == 0 ? 2 :
      p + 4 + sig_tot + 136 > bl ? 1 : e
    ) :
    is_p1 == 1 ? (ok_chr == 0 ? 4 : e) :
    is_p2 == 1 ? (kt_ok == 0 ? 3 : e) :
    is_p3 == 1 ? (
      ok_chr == 0 ? 5 :
      (cnt == 63 && p + 5 + pt > bl) ? 1 : e
    ) : e in
  let nd =
    is_p0 == 1 ? ((p == bl || p + 4 > bl || cc >= 8 || st_ok == 0 || p + 4 + sig_tot + 136 > bl) ? 1 : d) :
    is_p1 == 1 ? (ok_chr == 0 ? 1 : d) :
    is_p2 == 1 ? (kt_ok == 0 ? 1 : d) :
    is_p3 == 1 ? ((ok_chr == 0 || (cnt == 63 && p + 5 + pt > bl)) ? 1 : d) : d in
  let nph =
    nd == 1 ? ph :
    is_p0 == 1 ? 1 :
    (is_p1 == 1 && cnt == 63) ? 2 :
    is_p2 == 1 ? 3 :
    (is_p3 == 1 && cnt == 63) ? 0 : ph in
  let np =
    nd == 1 ? p :
    is_p0 == 1 ? p + 4 + sig_tot :
    is_p1 == 1 ? p + 1 :
    is_p2 == 1 ? p + 4 :
    (is_p3 == 1 && cnt == 63) ? p + 5 + pt :
    is_p3 == 1 ? p + 1 : p in
  let ncnt =
    nd == 1 ? cnt :
    ((is_p1 == 1 || is_p3 == 1) && cnt < 63) ? cnt + 1 : 0 in
  let npt = (nd == 0 && is_p2 == 1) ? nxt_pt : pt in
  let ncc = (nd == 0 && is_p3 == 1 && cnt == 63) ? cc + 1 : cc in
  let s1 = w(s, 66, np) in
  let s2 = w(s1, 67, ne) in
  let s3 = w(s2, 68, ncc) in
  let s4 = w(s3, 69, nd) in
  let s5 = w(s4, 70, nph) in
  let s6 = w(s5, 71, ncnt) in
  w(s6, 72, npt);

fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0) in
  let bl = r(s0, 65) in
  let s1 = w(s0, 67, bl < 128 ? 1 : 0) in
  let s2 = w(s1, 69, bl < 128 ? 1 : 0) in
  let s3 = iterate(wii_step, 1088, s2) in
  let d = r(s3, 69) in
  let e = r(s3, 67) in
  w(s3, 67, (d == 0 && e == 0) ? 6 : e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_ecdsa(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_one(s, 1, 2), 1, 0);
fn t02(s:ints) -> ints = rec_test(build_one(s, 1, 1), 2, 0);
fn t03(s:ints) -> ints = rec_test(build_one(s, 0, 1), 3, 0);
fn t04(s:ints) -> ints = rec_test(build_one(s, 0, 0), 4, 0);
fn t05(s:ints) -> ints = rec_test(build_two_ecdsa(s), 5, 0);
fn t06(s:ints) -> ints = rec_test(build_three_wii(s), 6, 0);
fn t07(s:ints) -> ints = rec_test(build_n_ecdsa(s, 8), 7, 0);
fn t08(s:ints) -> ints = rec_test(wb(wb(build_ecdsa(s), 128, 32), 191, 126), 8, 0);  // issuer space/~
fn t09(s:ints) -> ints = rec_test(wb(wb(build_ecdsa(s), 196, 32), 259, 126), 9, 0);  // child space/~
fn t10(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 128, 0), 10, 0);                // all-NUL issuer
fn t11(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 196, 0), 11, 0);                // all-NUL child
fn t12(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 191, 90), 12, 0);               // issuer[63]='Z'
fn t13(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 259, 57), 13, 0);               // child[63]='9'

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_ecdsa(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_ecdsa(s), 65, 3), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_ecdsa(s), 65, 383), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_one(s, 1, 2), 65, 575), 17, 1);
fn t18(s:ints) -> ints = rec_test(w(build_one(s, 1, 1), 65, 767), 18, 1);
fn t19(s:ints) -> ints = rec_test(w(build_one(s, 0, 1), 65, 1023), 19, 1);
fn t20(s:ints) -> ints = rec_test(w(build_one(s, 0, 0), 65, 1279), 20, 1);
fn t21(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 3, 3), 21, 2);
fn t22(s:ints) -> ints = rec_test(wb(wb(build_ecdsa(s), 1, 0), 3, 0), 22, 2);
fn t23(s:ints) -> ints = rec_test(wb(wb(build_ecdsa(s), 1, 2), 3, 0), 23, 2);
fn t24(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 0, 1), 24, 2);
fn t25(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 195, 3), 25, 3);
fn t26(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 195, 255), 26, 3);
fn t27(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 194, 1), 27, 3);
fn t28(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 192, 1), 28, 3);
fn t29(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 128, 1), 29, 4);
fn t30(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 128, 31), 30, 4);
fn t31(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 191, 127), 31, 4);
fn t32(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 160, 255), 32, 4);
fn t33(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 196, 10), 33, 5);
fn t34(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 196, 31), 34, 5);
fn t35(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 259, 127), 35, 5);
fn t36(s:ints) -> ints = rec_test(wb(build_ecdsa(s), 228, 128), 36, 5);
fn t37(s:ints) -> ints = rec_test(w(build_ecdsa(s), 65, 385), 37, 7);    // 1 byte trailing garbage
fn t38(s:ints) -> ints = rec_test(w(build_ecdsa(s), 65, 388), 38, 2);    // 4-byte bad trailing sig_type
fn t39(s:ints) -> ints = rec_test(build_n_ecdsa(s, 9), 39, 6);           // 9 certs > max 8
fn t40(s:ints) -> ints = rec_test(w(build_two_ecdsa(s), 65, 767), 40, 1);// 2nd cert truncated
fn t41(s:ints) -> ints = rec_test(wb(build_two_ecdsa(s), 387, 9), 41, 2);// 2nd cert bad sig_type
fn t42(s:ints) -> ints = rec_test(wb(build_two_ecdsa(s), 579, 9), 42, 3);// 2nd cert bad key_type
fn t43(s:ints) -> ints = rec_test(wb(build_two_ecdsa(s), 580, 1), 43, 5);// 2nd cert bad child_name

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn pass_sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(pass_sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
