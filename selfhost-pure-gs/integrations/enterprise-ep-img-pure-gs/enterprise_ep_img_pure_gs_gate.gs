// Pure-GS zero-libc validator for Enterprise 64/128 EXOS 16-byte module header (0x00..0x0F).
// Strict linear s:ints, flat iterate loops, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_res, 67=err.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0x0F -> slots 256..271).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 16, s);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(s0, 0, 0) in     // EXOS lead byte = 0x00
  let s2 = wb(s1, 1, 5) in     // module_type = 5 (Z80 program)
  let s3 = wb(s2, 2, 16) in    // module_len = 16
  let s4 = wb(s3, 3, 0) in
  w(s4, 65, 32);               // 16 + 16 = 32

fn build_type_len(s:ints, mtype:int, mlen:int, blen:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(s0, 0, 0) in
  let s2 = wb(s1, 1, mtype) in
  let s3 = wb(s2, 2, mlen & 255) in
  let s4 = wb(s3, 3, (mlen >> 8) & 255) in
  w(s4, 65, blen);

fn scan_res_step(s:ints, i:int) -> ints =
  let b = rb(s, 4 + i) in
  let br = r(s, 66) in
  w(s, 66, b != 0 ? 1 : br);

// Error codes:
// 1 = truncation (<16), 2 = non-zero lead byte (0x00!=0x00),
// 3 = invalid module_type (not 1..10), 4 = zero module_len,
// 5 = OOB module_len (16 + module_len > buf_len), 6 = non-zero reserved byte (0x04..0x0F).
fn validate_all(s:ints) -> ints =
  let s0 = w(w(s, 66, 0), 67, 0) in
  let s1 = iterate(scan_res_step, 12, s0) in
  let bl = r(s1, 65) in
  let lead = rb(s1, 0) in
  let mt = rb(s1, 1) in
  let mlen = rb(s1, 2) | (rb(s1, 3) << 8) in
  let br = r(s1, 66) in
  let e =
    bl < 16 ? 1 :
    lead != 0 ? 2 :
    (mt < 1 || mt > 10) ? 3 :
    mlen == 0 ? 4 :
    16 + mlen > bl ? 5 :
    br != 0 ? 6 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..14)
fn t00(s:ints) -> ints = rec_test(build_base(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_type_len(s, 1, 1, 17), 1, 0);
fn t02(s:ints) -> ints = rec_test(build_type_len(s, 2, 2, 18), 2, 0);
fn t03(s:ints) -> ints = rec_test(build_type_len(s, 3, 4, 20), 3, 0);
fn t04(s:ints) -> ints = rec_test(build_type_len(s, 4, 16, 32), 4, 0);        // relocatable
fn t05(s:ints) -> ints = rec_test(build_type_len(s, 5, 256, 272), 5, 0);      // Z80 program
fn t06(s:ints) -> ints = rec_test(build_type_len(s, 6, 32, 48), 6, 0);
fn t07(s:ints) -> ints = rec_test(build_type_len(s, 7, 64, 80), 7, 0);
fn t08(s:ints) -> ints = rec_test(build_type_len(s, 8, 128, 144), 8, 0);
fn t09(s:ints) -> ints = rec_test(build_type_len(s, 9, 512, 528), 9, 0);
fn t10(s:ints) -> ints = rec_test(build_type_len(s, 10, 1024, 1040), 10, 0);  // extension
fn t11(s:ints) -> ints = rec_test(build_type_len(s, 5, 65535, 65551), 11, 0); // max LE16 len
fn t12(s:ints) -> ints = rec_test(build_type_len(s, 5, 16, 100), 12, 0);      // trailing bytes ok
fn t13(s:ints) -> ints = rec_test(build_type_len(s, 1, 255, 271), 13, 0);
fn t14(s:ints) -> ints = rec_test(build_type_len(s, 10, 256, 272), 14, 0);

// Negative vectors (15..43)
fn t15(s:ints) -> ints = rec_test(w(build_base(s), 65, 0), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_base(s), 65, 1), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_base(s), 65, 15), 17, 1);
fn t18(s:ints) -> ints = rec_test(wb(build_base(s), 0, 1), 18, 2);
fn t19(s:ints) -> ints = rec_test(wb(build_base(s), 0, 127), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_base(s), 0, 255), 20, 2);
fn t21(s:ints) -> ints = rec_test(build_type_len(s, 0, 16, 32), 21, 3);
fn t22(s:ints) -> ints = rec_test(build_type_len(s, 11, 16, 32), 22, 3);
fn t23(s:ints) -> ints = rec_test(build_type_len(s, 16, 16, 32), 23, 3);
fn t24(s:ints) -> ints = rec_test(build_type_len(s, 128, 16, 32), 24, 3);
fn t25(s:ints) -> ints = rec_test(build_type_len(s, 255, 16, 32), 25, 3);
fn t26(s:ints) -> ints = rec_test(build_type_len(s, 5, 0, 16), 26, 4);
fn t27(s:ints) -> ints = rec_test(build_type_len(s, 5, 0, 64), 27, 4);
fn t28(s:ints) -> ints = rec_test(build_type_len(s, 5, 1, 16), 28, 5);
fn t29(s:ints) -> ints = rec_test(build_type_len(s, 5, 17, 32), 29, 5);
fn t30(s:ints) -> ints = rec_test(build_type_len(s, 5, 256, 271), 30, 5);
fn t31(s:ints) -> ints = rec_test(build_type_len(s, 5, 65535, 65550), 31, 5);
fn t32(s:ints) -> ints = rec_test(wb(build_base(s), 4, 1), 32, 6);
fn t33(s:ints) -> ints = rec_test(wb(build_base(s), 5, 2), 33, 6);
fn t34(s:ints) -> ints = rec_test(wb(build_base(s), 6, 4), 34, 6);
fn t35(s:ints) -> ints = rec_test(wb(build_base(s), 7, 8), 35, 6);
fn t36(s:ints) -> ints = rec_test(wb(build_base(s), 8, 16), 36, 6);
fn t37(s:ints) -> ints = rec_test(wb(build_base(s), 9, 32), 37, 6);
fn t38(s:ints) -> ints = rec_test(wb(build_base(s), 10, 64), 38, 6);
fn t39(s:ints) -> ints = rec_test(wb(build_base(s), 11, 128), 39, 6);
fn t40(s:ints) -> ints = rec_test(wb(build_base(s), 12, 255), 40, 6);
fn t41(s:ints) -> ints = rec_test(wb(build_base(s), 13, 1), 41, 6);
fn t42(s:ints) -> ints = rec_test(wb(build_base(s), 14, 1), 42, 6);
fn t43(s:ints) -> ints = rec_test(wb(build_base(s), 15, 1), 43, 6);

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
