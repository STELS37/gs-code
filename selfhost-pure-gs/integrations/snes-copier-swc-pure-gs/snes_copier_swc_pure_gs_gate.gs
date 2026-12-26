// Pure-GS zero-libc validator for SNES Super Wild Card (.swc) 512-byte copier header.
// Strict linear s:ints, flat iterate loops, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_pad, 67=err.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0x1FF -> slots 256..767).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 512, s);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(s0, 0, 128) in   // rom_size_8k = 128 (1 MiB)
  let s2 = wb(s1, 1, 0) in
  let s3 = wb(s2, 2, 0) in     // emulation_mode = 0x00
  let s4 = wb(s3, 8, 170) in   // 0xAA
  let s5 = wb(s4, 9, 187) in   // 0xBB
  let s6 = wb(s5, 10, 4) in    // 0x04
  w(s6, 65, 512);

fn build_size(s:ints, sz:int) -> ints =
  let s0 = build_base(s) in
  let s1 = wb(s0, 0, sz & 255) in
  wb(s1, 1, (sz >> 8) & 255);

fn scan_pad_step(s:ints, i:int) -> ints =
  let b = rb(s, 11 + i) in
  let bp = r(s, 66) in
  w(s, 66, b != 0 ? 1 : bp);

// Error codes:
// 1 = truncation (<512), 2 = invalid rom_size_8k (0 or >1024),
// 3 = non-zero bytes in 0x03..0x07, 4 = bad 0xAA 0xBB 0x04 signature at 0x08..0x0A,
// 5 = non-zero padding in 0x0B..0x1FF.
fn validate_all(s:ints) -> ints =
  let s0 = w(w(s, 66, 0), 67, 0) in
  let s1 = iterate(scan_pad_step, 501, s0) in
  let bl = r(s1, 65) in
  let sz = rb(s1, 0) | (rb(s1, 1) << 8) in
  let z37 = rb(s1, 3) | rb(s1, 4) | rb(s1, 5) | rb(s1, 6) | rb(s1, 7) in
  let sig_ok = (rb(s1, 8) == 170 && rb(s1, 9) == 187 && rb(s1, 10) == 4) ? 1 : 0 in
  let bp = r(s1, 66) in
  let e =
    bl < 512 ? 1 :
    (sz < 1 || sz > 1024) ? 2 :
    z37 != 0 ? 3 :
    sig_ok == 0 ? 4 :
    bp != 0 ? 5 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..14)
fn t00(s:ints) -> ints = rec_test(build_base(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_size(s, 1), 1, 0);         // min 8 KiB
fn t02(s:ints) -> ints = rec_test(build_size(s, 64), 2, 0);        // 512 KiB
fn t03(s:ints) -> ints = rec_test(build_size(s, 256), 3, 0);       // 2 MiB
fn t04(s:ints) -> ints = rec_test(build_size(s, 512), 4, 0);       // 4 MiB
fn t05(s:ints) -> ints = rec_test(build_size(s, 1024), 5, 0);      // max 8 MiB
fn t06(s:ints) -> ints = rec_test(wb(build_base(s), 2, 48), 6, 0); // HiROM flag 0x30
fn t07(s:ints) -> ints = rec_test(wb(build_base(s), 2, 64), 7, 0); // multi-part flag 0x40
fn t08(s:ints) -> ints = rec_test(wb(build_base(s), 2, 12), 8, 0); // SRAM size bits 0x0C
fn t09(s:ints) -> ints = rec_test(wb(build_base(s), 2, 128), 9, 0);// emulation bit 7
fn t10(s:ints) -> ints = rec_test(wb(build_base(s), 2, 255), 10, 0);// all emu bits set
fn t11(s:ints) -> ints = rec_test(w(build_base(s), 65, 513), 11, 0);// header + 1B ROM
fn t12(s:ints) -> ints = rec_test(w(build_base(s), 65, 1024), 12, 0);// header + 512B ROM
fn t13(s:ints) -> ints = rec_test(build_size(s, 255), 13, 0);      // 0x00FF boundary
fn t14(s:ints) -> ints = rec_test(build_size(s, 257), 14, 0);      // 0x0101 boundary

// Negative vectors (15..43)
fn t15(s:ints) -> ints = rec_test(w(build_base(s), 65, 0), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_base(s), 65, 1), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_base(s), 65, 11), 17, 1);
fn t18(s:ints) -> ints = rec_test(w(build_base(s), 65, 511), 18, 1);
fn t19(s:ints) -> ints = rec_test(build_size(s, 0), 19, 2);
fn t20(s:ints) -> ints = rec_test(build_size(s, 1025), 20, 2);
fn t21(s:ints) -> ints = rec_test(build_size(s, 2048), 21, 2);
fn t22(s:ints) -> ints = rec_test(build_size(s, 65535), 22, 2);
fn t23(s:ints) -> ints = rec_test(wb(build_base(s), 3, 1), 23, 3);
fn t24(s:ints) -> ints = rec_test(wb(build_base(s), 4, 255), 24, 3);
fn t25(s:ints) -> ints = rec_test(wb(build_base(s), 5, 16), 25, 3);
fn t26(s:ints) -> ints = rec_test(wb(build_base(s), 6, 1), 26, 3);
fn t27(s:ints) -> ints = rec_test(wb(build_base(s), 7, 128), 27, 3);
fn t28(s:ints) -> ints = rec_test(wb(build_base(s), 8, 171), 28, 4);// 0xAB
fn t29(s:ints) -> ints = rec_test(wb(build_base(s), 8, 0), 29, 4);
fn t30(s:ints) -> ints = rec_test(wb(build_base(s), 9, 186), 30, 4);// 0xBA
fn t31(s:ints) -> ints = rec_test(wb(build_base(s), 9, 0), 31, 4);
fn t32(s:ints) -> ints = rec_test(wb(build_base(s), 10, 0), 32, 4);
fn t33(s:ints) -> ints = rec_test(wb(build_base(s), 10, 5), 33, 4); // 0x05 (FIG/other)
fn t34(s:ints) -> ints = rec_test(wb(build_base(s), 10, 7), 34, 4);
fn t35(s:ints) -> ints = rec_test(wb(build_base(s), 10, 255), 35, 4);
fn t36(s:ints) -> ints = rec_test(wb(build_base(s), 11, 1), 36, 5); // first pad byte
fn t37(s:ints) -> ints = rec_test(wb(build_base(s), 12, 255), 37, 5);
fn t38(s:ints) -> ints = rec_test(wb(build_base(s), 64, 32), 38, 5);
fn t39(s:ints) -> ints = rec_test(wb(build_base(s), 128, 1), 39, 5);
fn t40(s:ints) -> ints = rec_test(wb(build_base(s), 255, 170), 40, 5);
fn t41(s:ints) -> ints = rec_test(wb(build_base(s), 384, 85), 41, 5);
fn t42(s:ints) -> ints = rec_test(wb(build_base(s), 510, 1), 42, 5);
fn t43(s:ints) -> ints = rec_test(wb(build_base(s), 511, 1), 43, 5); // last pad byte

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
