// Pure-GS zero-libc validator for Game Boy Advance Multiboot (.mb) 192-byte header.
// Strict linear s:ints, flat iterate loops, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=sum, 67=err, 68=chk_bad_title, 69=chk_bad_game, 70=chk_bad_maker.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0xFF -> slots 256..511).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 256, s);

fn sum_hdr_step(s:ints, i:int) -> ints =
  let cur = r(s, 66) in
  let b = rb(s, 160 + i) in
  w(s, 66, cur + b);

fn set_chk(s:ints) -> ints =
  let s1 = w(s, 66, 0) in
  let s2 = iterate(sum_hdr_step, 29, s1) in
  let sm = r(s2, 66) in
  let chk = (256 - ((sm + 25) & 255)) & 255 in
  wb(s2, 189, chk);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(s0, 3, 234) in   // 0xEA ARM unconditional B opcode
  let s2 = wb(s1, 178, 150) in // 0xB2 fixed_0x96 = 0x96
  let s3 = wb(s2, 179, 0) in   // 0xB3 main_unit_code = 0x00
  let s4 = w(s3, 65, 192) in
  set_chk(s4);

fn is_upper_alnum_nul(b:int) -> int =
  (b == 0 || (b >= 48 && b <= 57) || (b >= 65 && b <= 90)) ? 1 : 0;

fn is_title_chr(b:int) -> int =
  (is_upper_alnum_nul(b) == 1 || b == 32 || b == 45 || b == 95) ? 1 : 0;

fn scan_hdr_step(s:ints, i:int) -> ints =
  let b = rb(s, 160 + i) in
  let sm = r(s, 66) in
  let bt = r(s, 68) in
  let bg = r(s, 69) in
  let bm = r(s, 70) in
  let nbt = (i < 12 && is_title_chr(b) == 0) ? 1 : bt in
  let nbg = (i >= 12 && i < 16 && is_upper_alnum_nul(b) == 0) ? 1 : bg in
  let nbm = (i >= 16 && i < 18 && is_upper_alnum_nul(b) == 0) ? 1 : bm in
  let s1 = w(s, 66, sm + b) in
  let s2 = w(s1, 68, nbt) in
  let s3 = w(s2, 69, nbg) in
  w(s3, 70, nbm);

// Error codes:
// 1 = truncation (<192), 2 = bad branch opcode (0x03!=0xEA), 3 = bad fixed 0x96 (0xB2!=0x96),
// 4 = bad main_unit_code (0xB3!=0x00), 5 = bad title (0xA0..0xAB), 6 = bad game_code (0xAC..0xAF),
// 7 = bad maker_code (0xB0..0xB1), 8 = non-zero reserved (0xBE..0xBF), 9 = bad complement checksum (0xBD).
fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 66, 0), 67, 0), 68, 0), 69, 0), 70, 0) in
  let s1 = iterate(scan_hdr_step, 29, s0) in
  let bl = r(s1, 65) in
  let b03 = rb(s1, 3) in
  let b_b2 = rb(s1, 178) in
  let b_b3 = rb(s1, 179) in
  let b_bd = rb(s1, 189) in
  let b_be = rb(s1, 190) in
  let b_bf = rb(s1, 191) in
  let sm = r(s1, 66) in
  let exp_chk = (256 - ((sm + 25) & 255)) & 255 in
  let bt = r(s1, 68) in
  let bg = r(s1, 69) in
  let bm = r(s1, 70) in
  let e =
    bl < 192 ? 1 :
    b03 != 234 ? 2 :
    b_b2 != 150 ? 3 :
    b_b3 != 0 ? 4 :
    bt != 0 ? 5 :
    bg != 0 ? 6 :
    bm != 0 ? 7 :
    (b_be != 0 || b_bf != 0) ? 8 :
    b_bd != exp_chk ? 9 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

fn build_named(s:ints) -> ints =
  let s0 = build_base(s) in
  let s1 = wb(wb(wb(wb(s0, 160, 84), 161, 69), 162, 83), 163, 84) in // "TEST"
  let s2 = wb(wb(wb(wb(s1, 172, 65), 173, 66), 174, 67), 175, 69) in // "ABCE"
  let s3 = wb(wb(s2, 176, 48), 177, 49) in                           // "01"
  set_chk(s3);

fn fill_title_step(s:ints, i:int) -> ints = wb(s, 160 + i, 65 + i);
fn build_full_title(s:ints) -> ints =
  let s0 = build_base(s) in
  let s1 = iterate(fill_title_step, 12, s0) in
  set_chk(s1);

fn build_title_punct(s:ints) -> ints =
  let s0 = build_base(s) in
  let s1 = wb(wb(wb(wb(wb(s0, 160, 65), 161, 49), 162, 32), 163, 45), 164, 95) in // "A1 -_"
  set_chk(s1);

fn build_zero_chk(s:ints) -> ints =
  // Base sum = 0x96 (150); + 25 = 175. Add 81 at 0xB5 -> sum+25 = 256 -> chk = 0x00.
  let s0 = build_base(s) in
  set_chk(wb(s0, 181, 81));

fn build_ff_chk(s:ints) -> ints =
  // Base sum+25 = 175. Add 82 at 0xB5 -> sum+25 = 257 -> chk = 0xFF.
  let s0 = build_base(s) in
  set_chk(wb(s0, 181, 82));

// Positive vectors (0..15)
fn t00(s:ints) -> ints = rec_test(build_base(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_named(s), 1, 0);
fn t02(s:ints) -> ints = rec_test(build_full_title(s), 2, 0);
fn t03(s:ints) -> ints = rec_test(build_title_punct(s), 3, 0);
fn t04(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 180, 128)), 4, 0);
fn t05(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 180, 255)), 5, 0);
fn t06(s:ints) -> ints = rec_test(w(build_base(s), 65, 196), 6, 0);
fn t07(s:ints) -> ints = rec_test(w(build_base(s), 65, 256), 7, 0);
fn t08(s:ints) -> ints = rec_test(wb(wb(wb(build_base(s), 0, 46), 1, 0), 2, 0), 8, 0);
fn t09(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 188, 3)), 9, 0);
fn t10(s:ints) -> ints = rec_test(set_chk(wb(wb(wb(wb(build_base(s), 172, 48), 173, 49), 174, 50), 175, 51)), 10, 0);
fn t11(s:ints) -> ints = rec_test(set_chk(wb(wb(build_base(s), 176, 90), 177, 90)), 11, 0);
fn t12(s:ints) -> ints = rec_test(set_chk(wb(wb(build_base(s), 160, 65), 171, 90)), 12, 0);
fn t13(s:ints) -> ints = rec_test(set_chk(wb(wb(build_base(s), 160, 48), 171, 57)), 13, 0);
fn t14(s:ints) -> ints = rec_test(build_zero_chk(s), 14, 0);
fn t15(s:ints) -> ints = rec_test(build_ff_chk(s), 15, 0);

// Negative vectors (16..43)
fn t16(s:ints) -> ints = rec_test(w(build_base(s), 65, 0), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_base(s), 65, 191), 17, 1);
fn t18(s:ints) -> ints = rec_test(w(build_base(s), 65, 1), 18, 1);
fn t19(s:ints) -> ints = rec_test(wb(build_base(s), 3, 235), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_base(s), 3, 0), 20, 2);
fn t21(s:ints) -> ints = rec_test(wb(build_base(s), 3, 233), 21, 2);
fn t22(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 178, 149)), 22, 3);
fn t23(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 178, 0)), 23, 3);
fn t24(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 178, 255)), 24, 3);
fn t25(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 179, 1)), 25, 4);
fn t26(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 179, 255)), 26, 4);
fn t27(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 160, 97)), 27, 5);
fn t28(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 171, 122)), 28, 5);
fn t29(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 165, 31)), 29, 5);
fn t30(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 160, 127)), 30, 5);
fn t31(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 160, 33)), 31, 5);
fn t32(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 172, 97)), 32, 6);
fn t33(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 175, 32)), 33, 6);
fn t34(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 173, 45)), 34, 6);
fn t35(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 176, 97)), 35, 7);
fn t36(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 177, 32)), 36, 7);
fn t37(s:ints) -> ints = rec_test(set_chk(wb(build_base(s), 177, 128)), 37, 7);
fn t38(s:ints) -> ints = rec_test(wb(build_base(s), 190, 1), 38, 8);
fn t39(s:ints) -> ints = rec_test(wb(build_base(s), 191, 1), 39, 8);
fn t40(s:ints) -> ints =
  let s0 = build_base(s) in
  let c = rb(s0, 189) in
  rec_test(wb(s0, 189, c ^ 1), 40, 9);
fn t41(s:ints) -> ints =
  let s0 = build_base(s) in
  let c = rb(s0, 189) in
  rec_test(wb(s0, 189, (c + 1) & 255), 41, 9);
fn t42(s:ints) -> ints = rec_test(wb(build_base(s), 189, 0), 42, 9);
fn t43(s:ints) -> ints = rec_test(wb(build_base(s), 180, 1), 43, 9);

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
