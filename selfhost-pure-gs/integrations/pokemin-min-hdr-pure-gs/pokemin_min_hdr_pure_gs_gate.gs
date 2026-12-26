// Pure-GS zero-libc validator for Nintendo Pokemon Mini (.min) "MN" header & S1C88 vectors.
// Strict linear s:ints, flat iterate loops, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_gc, 67=err, 68=bad_title, 70=rom_size_kb.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0x1F -> slots 256..287).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 32, s);
fn fill_space_step(s:ints, i:int) -> ints = wb(s, 6 + i, 32);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(wb(s0, 0, 77), 1, 78) in                               // "MN"
  let s2 = wb(wb(wb(wb(s1, 2, 77), 3, 80), 4, 84), 5, 69) in         // "MPTE"
  let s3 = iterate(fill_space_step, 12, s2) in                       // 12-byte title spaces
  let s4 = wb(wb(wb(wb(s3, 18, 243), 19, 0), 20, 33), 21, 0) in      // JP 0x002100
  let s5 = wb(wb(wb(wb(s4, 22, 242), 23, 16), 24, 33), 25, 0) in     // CALL 0x002110
  w(w(s5, 65, 32), 70, 512);

fn is_upper_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90)) ? 1 : 0;

fn scan_hdr_step(s:ints, i:int) -> ints =
  let b = rb(s, i) in
  let bg = r(s, 66) in
  let bt = r(s, 68) in
  let nbg = (i >= 2 && i < 6 && is_upper_alnum(b) == 0) ? 1 : bg in
  let nbt = (i >= 6 && i < 18 && (b < 32 || b > 126)) ? 1 : bt in
  let s1 = w(s, 66, nbg) in
  w(s1, 68, nbt);

// Error codes:
// 1 = truncation (<32), 2 = bad "MN" magic, 3 = bad game_code (0x02..0x05),
// 4 = non-printable title (0x06..0x11), 5 = invalid S1C88 opcode/vector (>=0x200000),
// 6 = invalid rom_size_kb (not in {512, 1024, 2048}).
fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(s, 66, 0), 67, 0), 68, 0) in
  let s1 = iterate(scan_hdr_step, 18, s0) in
  let bl = r(s1, 65) in
  let mg_ok = (rb(s1, 0) == 77 && rb(s1, 1) == 78) ? 1 : 0 in
  let bg = r(s1, 66) in
  let bt = r(s1, 68) in
  let op0 = rb(s1, 18) in
  let op1 = rb(s1, 22) in
  let v0_ok = ((op0 == 242 || op0 == 243) && rb(s1, 21) < 32) ? 1 : 0 in
  let v1_ok = ((op1 == 242 || op1 == 243) && rb(s1, 25) < 32) ? 1 : 0 in
  let rk = r(s1, 70) in
  let rk_ok = (rk == 512 || rk == 1024 || rk == 2048) ? 1 : 0 in
  let e =
    bl < 32 ? 1 :
    mg_ok == 0 ? 2 :
    bg != 0 ? 3 :
    bt != 0 ? 4 :
    (v0_ok == 0 || v1_ok == 0) ? 5 :
    rk_ok == 0 ? 6 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_base(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(w(build_base(s), 70, 1024), 1, 0);
fn t02(s:ints) -> ints = rec_test(w(build_base(s), 70, 2048), 2, 0);
fn t03(s:ints) -> ints = rec_test(wb(build_base(s), 18, 242), 3, 0);         // reset CALL 0xF2
fn t04(s:ints) -> ints = rec_test(wb(build_base(s), 22, 243), 4, 0);         // irq JP 0xF3
fn t05(s:ints) -> ints = rec_test(wb(wb(build_base(s), 18, 242), 22, 242), 5, 0);
fn t06(s:ints) -> ints = rec_test(wb(wb(wb(build_base(s), 19, 255), 20, 255), 21, 31), 6, 0); // max 0x1FFFFF
fn t07(s:ints) -> ints = rec_test(wb(wb(wb(build_base(s), 23, 255), 24, 255), 25, 31), 7, 0);
fn t08(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_base(s), 2, 48), 3, 57), 4, 65), 5, 90), 8, 0); // "09AZ"
fn t09(s:ints) -> ints = rec_test(wb(wb(build_base(s), 6, 65), 17, 126), 9, 0);  // 'A'..'~'
fn t10(s:ints) -> ints = rec_test(wb(wb(build_base(s), 6, 32), 17, 48), 10, 0);  // ' '..'0'
fn t11(s:ints) -> ints = rec_test(w(build_base(s), 65, 33), 11, 0);
fn t12(s:ints) -> ints = rec_test(w(build_base(s), 65, 65536), 12, 0);
fn t13(s:ints) -> ints = rec_test(wb(build_base(s), 21, 0), 13, 0);

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_base(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_base(s), 65, 1), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_base(s), 65, 18), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_base(s), 65, 31), 17, 1);
fn t18(s:ints) -> ints = rec_test(wb(build_base(s), 0, 78), 18, 2);          // "NN"
fn t19(s:ints) -> ints = rec_test(wb(build_base(s), 0, 109), 19, 2);         // "mN"
fn t20(s:ints) -> ints = rec_test(wb(build_base(s), 1, 77), 20, 2);          // "MM"
fn t21(s:ints) -> ints = rec_test(wb(build_base(s), 1, 0), 21, 2);
fn t22(s:ints) -> ints = rec_test(wb(build_base(s), 2, 97), 22, 3);          // 'a'
fn t23(s:ints) -> ints = rec_test(wb(build_base(s), 3, 32), 23, 3);          // ' '
fn t24(s:ints) -> ints = rec_test(wb(build_base(s), 4, 45), 24, 3);          // '-'
fn t25(s:ints) -> ints = rec_test(wb(build_base(s), 5, 0), 25, 3);           // NUL
fn t26(s:ints) -> ints = rec_test(wb(build_base(s), 5, 122), 26, 3);         // 'z'
fn t27(s:ints) -> ints = rec_test(wb(build_base(s), 6, 0), 27, 4);           // NUL title[0]
fn t28(s:ints) -> ints = rec_test(wb(build_base(s), 6, 31), 28, 4);          // 0x1F
fn t29(s:ints) -> ints = rec_test(wb(build_base(s), 11, 10), 29, 4);         // LF mid-title
fn t30(s:ints) -> ints = rec_test(wb(build_base(s), 17, 127), 30, 4);        // DEL
fn t31(s:ints) -> ints = rec_test(wb(build_base(s), 17, 255), 31, 4);        // 0xFF
fn t32(s:ints) -> ints = rec_test(wb(build_base(s), 18, 241), 32, 5);        // bad op 0xF1
fn t33(s:ints) -> ints = rec_test(wb(build_base(s), 18, 244), 33, 5);        // bad op 0xF4
fn t34(s:ints) -> ints = rec_test(wb(build_base(s), 18, 0), 34, 5);          // bad op 0x00
fn t35(s:ints) -> ints = rec_test(wb(build_base(s), 21, 32), 35, 5);         // 0x200000 OOB
fn t36(s:ints) -> ints = rec_test(wb(build_base(s), 21, 128), 36, 5);        // bit-23 set
fn t37(s:ints) -> ints = rec_test(wb(build_base(s), 22, 0), 37, 5);          // bad irq op
fn t38(s:ints) -> ints = rec_test(wb(build_base(s), 25, 32), 38, 5);         // irq OOB
fn t39(s:ints) -> ints = rec_test(wb(build_base(s), 25, 255), 39, 5);
fn t40(s:ints) -> ints = rec_test(w(build_base(s), 70, 0), 40, 6);
fn t41(s:ints) -> ints = rec_test(w(build_base(s), 70, 256), 41, 6);
fn t42(s:ints) -> ints = rec_test(w(build_base(s), 70, 1536), 42, 6);
fn t43(s:ints) -> ints = rec_test(w(build_base(s), 70, 4096), 43, 6);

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
