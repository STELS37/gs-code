// Pure-GS zero-libc validator for Sega SG-1000 / SC-3000 (.sg) Z80 ROM headers & vectors.
// Strict linear s:ints, flat iterate (no nested iterate), no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=rom_size, 66=buf_len, 67=err, 68=zero_cnt, 69=ff_cnt.
// Buffer base: 256 (Z80 vector page 0x0000..0x007F -> offsets 0..127).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn fill_ff_step(s:ints, i:int) -> ints = wb(s, i, 255);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 128, s);
fn fill_ff(s:ints) -> ints = iterate(fill_ff_step, 128, s);

fn read_u16_le(s:ints, off:int) -> int =
  let lo = rb(s, off) in
  let hi = rb(s, off + 1) in
  lo + (hi * 256);

fn count_blank_step(s:ints, i:int) -> ints =
  let v = rb(s, i) in
  let zc = r(s, 68) in
  let fc = r(s, 69) in
  let nz = v == 0 ? zc + 1 : zc in
  let nf = v == 255 ? fc + 1 : fc in
  let s1 = w(s, 68, nz) in
  w(s1, 69, nf);

fn is_valid_rom_size(sz:int) -> int =
  (sz == 8192 || sz == 16384 || sz == 24576 || sz == 32768 || sz == 49152) ? 1 : 0;

// Allowed Z80 start opcodes at 0x0000:
// 0xF3 DI (243), 0xC3 JP (195), 0x31 LD SP (49), 0x00 NOP (0),
// 0xED IM (237), 0xAF XOR A (175), 0x3E LD A (62)
fn is_valid_rst00(op:int) -> int =
  (op == 243 || op == 195 || op == 49 || op == 0 || op == 237 || op == 175 || op == 62) ? 1 : 0;

// Allowed Z80 IRQ opcodes at 0x0038:
// DI(243), JP(195), RET(201), ED(237), EI(251), PUSH AF(245),
// EX AF(8), EXX(217), NOP(0), LD SP(49), LD A(62), XOR A(175), JR(24)
fn is_valid_irq38(op:int) -> int =
  (op == 243 || op == 195 || op == 201 || op == 237 || op == 251 ||
   op == 245 || op == 8 || op == 217 || op == 0 || op == 49 ||
   op == 62 || op == 175 || op == 24) ? 1 : 0;

// Allowed Z80 NMI opcodes at 0x0066:
// RET(201), ED(237), JP(195), DI(243), EI(251), PUSH AF(245),
// NOP(0), JR(24), PUSH HL(229), EXX(217), EX AF(8), LD A(62), XOR A(175)
fn is_valid_nmi66(op:int) -> int =
  (op == 201 || op == 237 || op == 195 || op == 243 || op == 251 ||
   op == 245 || op == 0 || op == 24 || op == 229 || op == 217 ||
   op == 8 || op == 62 || op == 175) ? 1 : 0;

fn build_valid(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(s0, 0, 243) in      // 0x0000: DI
  let s2 = wb(s1, 1, 237) in      // 0x0001: IM 1 prefix
  let s3 = wb(s2, 2, 86) in       // 0x0002: IM 1
  let s4 = wb(s3, 56, 201) in     // 0x0038: RET
  let s5 = wb(s4, 102, 237) in    // 0x0066: RETN prefix
  let s6 = wb(s5, 103, 69) in     // 0x0067: RETN
  let s7 = w(s6, 65, 32768) in    // 32 KB standard SG-1000 ROM
  w(s7, 66, 128);                 // full 128-byte vector window

fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(s, 67, 0), 68, 0), 69, 0) in
  let s1 = iterate(count_blank_step, 103, s0) in
  let sz = r(s1, 65) in
  let bl = r(s1, 66) in
  let zc = r(s1, 68) in
  let fc = r(s1, 69) in
  let op0 = rb(s1, 0) in
  let op38 = rb(s1, 56) in
  let op66 = rb(s1, 102) in
  let jp0 = read_u16_le(s1, 1) in
  let jp38 = read_u16_le(s1, 57) in
  let jp66 = read_u16_le(s1, 103) in
  let e =
    bl < 103 ? 1 :
    is_valid_rom_size(sz) == 0 ? 2 :
    zc == 103 ? 3 :
    fc == 103 ? 4 :
    is_valid_rst00(op0) == 0 ? 5 :
    is_valid_irq38(op38) == 0 ? 6 :
    is_valid_nmi66(op66) == 0 ? 7 :
    (op0 == 195 && jp0 >= sz) ? 8 :
    (op38 == 195 && jp38 >= sz) ? 10 :
    (op66 == 195 && bl < 105) ? 9 :
    (op66 == 195 && jp66 >= sz) ? 9 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..15)
fn t00(s:ints) -> ints = rec_test(build_valid(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(w(build_valid(s), 65, 8192), 1, 0);
fn t02(s:ints) -> ints = rec_test(w(build_valid(s), 65, 16384), 2, 0);
fn t03(s:ints) -> ints = rec_test(w(build_valid(s), 65, 24576), 3, 0);
fn t04(s:ints) -> ints = rec_test(w(build_valid(s), 65, 49152), 4, 0);
fn t05(s:ints) -> ints = rec_test(wb(wb(wb(build_valid(s), 0, 195), 1, 0), 2, 1), 5, 0); // JP 0x0100
fn t06(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 49), 6, 0);  // LD SP
fn t07(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 0), 7, 0);   // NOP
fn t08(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 237), 8, 0); // IM prefix
fn t09(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 175), 9, 0); // XOR A
fn t10(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 62), 10, 0); // LD A
fn t11(s:ints) -> ints = rec_test(wb(wb(wb(build_valid(s), 56, 195), 57, 128), 58, 0), 11, 0); // IRQ JP 0x0080
fn t12(s:ints) -> ints = rec_test(wb(build_valid(s), 56, 245), 12, 0); // IRQ PUSH AF
fn t13(s:ints) -> ints = rec_test(wb(build_valid(s), 102, 201), 13, 0); // NMI RET
fn t14(s:ints) -> ints = rec_test(wb(wb(wb(build_valid(s), 102, 195), 103, 0), 104, 2), 14, 0); // NMI JP 0x0200
fn t15(s:ints) -> ints = rec_test(w(build_valid(s), 66, 103), 15, 0); // exact min vector window

// Negative vectors (16..43)
fn t16(s:ints) -> ints = rec_test(w(build_valid(s), 66, 0), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_valid(s), 66, 56), 17, 1);
fn t18(s:ints) -> ints = rec_test(w(build_valid(s), 66, 102), 18, 1);
fn t19(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 19, 2);
fn t20(s:ints) -> ints = rec_test(w(build_valid(s), 65, 4096), 20, 2);
fn t21(s:ints) -> ints = rec_test(w(build_valid(s), 65, 12288), 21, 2);
fn t22(s:ints) -> ints = rec_test(w(build_valid(s), 65, 20000), 22, 2);
fn t23(s:ints) -> ints = rec_test(w(build_valid(s), 65, 65536), 23, 2);
fn t24(s:ints) -> ints = rec_test(w(build_valid(s), 65, 131072), 24, 2);
fn t25(s:ints) -> ints = rec_test(w(w(clear_buf(s), 65, 32768), 66, 128), 25, 3); // all-0x00 blank
fn t26(s:ints) -> ints = rec_test(w(w(fill_ff(s), 65, 32768), 66, 128), 26, 4);   // all-0xFF blank
fn t27(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 118), 27, 5); // HALT at 0x0000
fn t28(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 255), 28, 5); // RST 38h at 0x0000
fn t29(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 199), 29, 5); // RST 00h at 0x0000
fn t30(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 219), 30, 5); // IN at 0x0000
fn t31(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 211), 31, 5); // OUT at 0x0000
fn t32(s:ints) -> ints = rec_test(wb(build_valid(s), 56, 118), 32, 6); // HALT at IRQ
fn t33(s:ints) -> ints = rec_test(wb(build_valid(s), 56, 255), 33, 6); // RST 38h at IRQ
fn t34(s:ints) -> ints = rec_test(wb(build_valid(s), 56, 231), 34, 6); // RST 20h at IRQ
fn t35(s:ints) -> ints = rec_test(wb(build_valid(s), 102, 118), 35, 7); // HALT at NMI
fn t36(s:ints) -> ints = rec_test(wb(build_valid(s), 102, 255), 36, 7); // RST 38h at NMI
fn t37(s:ints) -> ints = rec_test(wb(build_valid(s), 102, 207), 37, 7); // RST 08h at NMI
fn t38(s:ints) -> ints = rec_test(wb(build_valid(s), 102, 219), 38, 7); // IN at NMI
fn t39(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 0, 195), 1, 0), 2, 32), 65, 8192), 39, 8); // JP 0x2000 == sz
fn t40(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 0, 195), 1, 255), 2, 255), 65, 32768), 40, 8); // JP 0xFFFF >= sz
fn t41(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 56, 195), 57, 0), 58, 64), 65, 16384), 41, 10); // IRQ JP 0x4000 == sz
fn t42(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 102, 195), 103, 0), 104, 128), 65, 32768), 42, 9); // NMI JP 0x8000 == sz
fn t43(s:ints) -> ints = rec_test(w(wb(build_valid(s), 102, 195), 66, 104), 43, 9); // NMI JP truncated operand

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
