// SNES SPC700 (.spc) 256-byte Sound File Header & ID666 Validator (Pure-GS Zero-Libc)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (256 bytes):
//   0x00..0x20 (33 B): ASCII magic "SNES-SPC700 Sound File Data v0.30"
//   0x21..0x22 (2 B):  0x1A, 0x1A terminator
//   0x23       (1 B):  ID666 tag presence (26=present, 27=absent)
//   0x24       (1 B):  version minor (30 for v0.30)
//   0x25..0x26 (2 B):  PC register (LE16, 0..65535)
//   0x27..0x2B (5 B):  A, X, Y, PSW, SP registers (u8)
//   0x2C..0x2D (2 B):  reserved
//   ID666 text fields (validated when byte[0x23] == 26):
//     0x2E..0x4D (32 B): song title (NUL or printable ASCII 0x20..0x7E)
//     0x4E..0x6D (32 B): game title
//     0x6E..0x7D (16 B): dumper name
//     0x7E..0x9D (32 B): comments
//     0x9E..0xA8 (11 B): dump date
//     0xA9..0xAB (3 B):  seconds before fade (NUL or ASCII '0'..'9')
//     0xAC..0xB0 (5 B):  fade length ms (NUL or ASCII '0'..'9')
//     0xB1..0xD0 (32 B): artist name
//     0xD1       (1 B):  default channel disables (0 or 1)
//     0xD2       (1 B):  emulator ID (0..6 or '0'..'6')
//
// Memory layout in s:ints (8192 ints):
//   [0..255]     working SPC header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  (v >= lo) ? ((v <= hi) ? 1 : 0) : 0;

fn is_text_byte(v:int) -> int =
  (v == 0) ? 1 : in_range(v, 32, 126);

fn is_digit_or_nul(v:int) -> int =
  (v == 0) ? 1 : in_range(v, 48, 57);

fn is_emu_id(v:int) -> int =
  (in_range(v, 0, 6) == 1) ? 1 : in_range(v, 48, 54);

fn check_magic_a(s:ints) -> int =
  // "SNES-SPC700 " (0..11)
  (b_at(s, 0) != 83) ? 0 :
  ((b_at(s, 1) != 78) ? 0 :
  ((b_at(s, 2) != 69) ? 0 :
  ((b_at(s, 3) != 83) ? 0 :
  ((b_at(s, 4) != 45) ? 0 :
  ((b_at(s, 5) != 83) ? 0 :
  ((b_at(s, 6) != 80) ? 0 :
  ((b_at(s, 7) != 67) ? 0 :
  ((b_at(s, 8) != 55) ? 0 :
  ((b_at(s, 9) != 48) ? 0 :
  ((b_at(s, 10) != 48) ? 0 :
  ((b_at(s, 11) != 32) ? 0 : 1)))))))))));

fn check_magic_b(s:ints) -> int =
  // "Sound File " (12..22)
  (b_at(s, 12) != 83) ? 0 :
  ((b_at(s, 13) != 111) ? 0 :
  ((b_at(s, 14) != 117) ? 0 :
  ((b_at(s, 15) != 110) ? 0 :
  ((b_at(s, 16) != 100) ? 0 :
  ((b_at(s, 17) != 32) ? 0 :
  ((b_at(s, 18) != 70) ? 0 :
  ((b_at(s, 19) != 105) ? 0 :
  ((b_at(s, 20) != 108) ? 0 :
  ((b_at(s, 21) != 101) ? 0 :
  ((b_at(s, 22) != 32) ? 0 : 1))))))))));

fn check_magic_c(s:ints) -> int =
  // "Data v0.30" (23..32)
  (b_at(s, 23) != 68) ? 0 :
  ((b_at(s, 24) != 97) ? 0 :
  ((b_at(s, 25) != 116) ? 0 :
  ((b_at(s, 26) != 97) ? 0 :
  ((b_at(s, 27) != 32) ? 0 :
  ((b_at(s, 28) != 118) ? 0 :
  ((b_at(s, 29) != 48) ? 0 :
  ((b_at(s, 30) != 46) ? 0 :
  ((b_at(s, 31) != 51) ? 0 :
  ((b_at(s, 32) != 48) ? 0 : 1)))))))));

fn check_magic(s:ints) -> int =
  (check_magic_a(s) == 0) ? 0 :
  ((check_magic_b(s) == 0) ? 0 :
   check_magic_c(s));

fn check_txt4(s:ints, off:int) -> int =
  (is_text_byte(b_at(s, off)) == 0) ? 0 :
  ((is_text_byte(b_at(s, off + 1)) == 0) ? 0 :
  ((is_text_byte(b_at(s, off + 2)) == 0) ? 0 :
   is_text_byte(b_at(s, off + 3))));

fn check_txt8(s:ints, off:int) -> int =
  (check_txt4(s, off) == 0) ? 0 : check_txt4(s, off + 4);

fn check_txt16(s:ints, off:int) -> int =
  (check_txt8(s, off) == 0) ? 0 : check_txt8(s, off + 8);

fn check_txt32(s:ints, off:int) -> int =
  (check_txt16(s, off) == 0) ? 0 : check_txt16(s, off + 16);

fn check_date11(s:ints, off:int) -> int =
  (check_txt8(s, off) == 0) ? 0 :
  ((is_text_byte(b_at(s, off + 8)) == 0) ? 0 :
  ((is_text_byte(b_at(s, off + 9)) == 0) ? 0 :
   is_text_byte(b_at(s, off + 10))));

fn check_digits3(s:ints, off:int) -> int =
  (is_digit_or_nul(b_at(s, off)) == 0) ? 0 :
  ((is_digit_or_nul(b_at(s, off + 1)) == 0) ? 0 :
   is_digit_or_nul(b_at(s, off + 2)));

fn check_digits5(s:ints, off:int) -> int =
  (check_digits3(s, off) == 0) ? 0 :
  ((is_digit_or_nul(b_at(s, off + 3)) == 0) ? 0 :
   is_digit_or_nul(b_at(s, off + 4)));

fn check_regs(s:ints) -> int =
  (in_range(b_at(s, 37), 0, 255) == 0) ? 0 :
  ((in_range(b_at(s, 38), 0, 255) == 0) ? 0 :
  ((in_range(b_at(s, 39), 0, 255) == 0) ? 0 :
  ((in_range(b_at(s, 40), 0, 255) == 0) ? 0 :
  ((in_range(b_at(s, 41), 0, 255) == 0) ? 0 :
  ((in_range(b_at(s, 42), 0, 255) == 0) ? 0 :
   in_range(b_at(s, 43), 0, 255))))));

fn check_id666(s:ints) -> int =
  (check_txt32(s, 46) == 0) ? 0 :
  ((check_txt32(s, 78) == 0) ? 0 :
  ((check_txt16(s, 110) == 0) ? 0 :
  ((check_txt32(s, 126) == 0) ? 0 :
  ((check_date11(s, 158) == 0) ? 0 :
  ((check_digits3(s, 169) == 0) ? 0 :
  ((check_digits5(s, 172) == 0) ? 0 :
  ((check_txt32(s, 177) == 0) ? 0 :
  ((in_range(b_at(s, 209), 0, 1) == 0) ? 0 :
   is_emu_id(b_at(s, 210))))))))));

fn validate_spc(s:ints, buf_len:int) -> int =
  (buf_len < 256) ? 0 :
  ((check_magic(s) == 0) ? 0 :
  ((b_at(s, 33) != 26) ? 0 :
  ((b_at(s, 34) != 26) ? 0 :
  ((in_range(b_at(s, 35), 26, 27) == 0) ? 0 :
  ((b_at(s, 36) != 30) ? 0 :
  ((check_regs(s) == 0) ? 0 :
   ((b_at(s, 35) == 26) ? check_id666(s) : 1)))))));

fn __l_z4(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, off, 0), off + 1, 0), off + 2, 0), off + 3, 0);

fn __l_z16(s:ints, off:int) -> ints =
  __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);

fn __l_z64(s:ints, off:int) -> ints =
  __l_z16(__l_z16(__l_z16(__l_z16(s, off), off + 16), off + 32), off + 48);

fn __l_clear256(s:ints) -> ints =
  __l_z64(__l_z64(__l_z64(__l_z64(s, 0), 64), 128), 192);

fn __l_put_magic_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(s,
    0, 83), 1, 78), 2, 69), 3, 83),
    4, 45), 5, 83), 6, 80), 7, 67),
    8, 55), 9, 48), 10, 48), 11, 32);

fn __l_put_magic_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(s,
    12, 83), 13, 111), 14, 117), 15, 110),
    16, 100), 17, 32), 18, 70), 19, 105),
    20, 108), 21, 101), 22, 32);

fn __l_put_magic_c(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(s,
    23, 68), 24, 97), 25, 116), 26, 97),
    27, 32), 28, 118), 29, 48), 30, 46),
    31, 51), 32, 48);

fn __l_put_id666_sample(s:ints) -> ints =
  // song="Test", game="SNES", dumper="GS", comment="OK", date="12/26/2026", dur="180", fade="05000", artist="CPU", ch=0, emu=2
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(s,
    46, 84), 47, 101), 48, 115), 49, 116),
    78, 83), 79, 78), 80, 69), 81, 83),
    110, 71), 111, 83),
    126, 79), 127, 75),
    158, 49), 159, 50), 160, 47), 161, 50),
    169, 49), 170, 56), 171, 48),
    210, 2);

fn seed_valid(s:ints) -> ints =
  __l_put_id666_sample(
    ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(
      __l_put_magic_c(__l_put_magic_b(__l_put_magic_a(__l_clear256(s)))),
      33, 26), 34, 26), 35, 26), 36, 30),
      37, 0), 38, 128), 39, 1), 43, 239));

fn seed_no_tag(s:ints) -> ints =
  ints_set(seed_valid(s), 35, 27);

fn __l_write_res(s:ints, idx:int, ok:int, tot:int, pas:int, fal:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    8000 + idx, ok),
    7937, tot),
    7938, pas),
    7939, fal),
    7940, idx),
    7941, ok);

fn __l_record_res(s:ints, idx:int, ok:int) -> ints =
  __l_write_res(s, idx, ok,
    ints_get(s, 7937, 0) + 1,
    ints_get(s, 7938, 0) + ok,
    ints_get(s, 7939, 0) + (1 - ok));

fn __l_run_one(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  __l_record_res(s, idx, (validate_spc(s, buf_len) == exp) ? 1 : 0);

// Batch 1: valid headers, registers, ID666 modes & emulator IDs (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 256, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 66048, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_no_tag(s), 2, 256, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_no_tag(s), 46, 1), 3, 256, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 209, 1), 4, 256, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 210, 0), 5, 256, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 210, 6), 6, 256, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 210, 48), 7, 256, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 210, 54), 8, 256, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_valid(s), 37, 255), 38, 255), 9, 256, 1);
fn t10(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_valid(s), 172, 48), 176, 57), 10, 256, 1);
fn t11(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_valid(s), 177, 65), 208, 126), 11, 256, 1);

// Batch 2: truncation & magic corruption (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 33, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 255, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 82), 15, 256, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 32), 16, 256, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 54), 17, 256, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 12, 115), 18, 256, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 18, 102), 19, 256, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 23, 100), 20, 256, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 28, 86), 21, 256, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 31, 50), 22, 256, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 32, 49), 23, 256, 0);

// Batch 3: terminators, ID666 flag, version minor, register bounds (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 33, 0), 24, 256, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 34, 27), 25, 256, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 35, 25), 26, 256, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 35, 28), 27, 256, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 36, 29), 28, 256, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 36, 31), 29, 256, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 37, 256), 30, 256, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 38, -1), 31, 256, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 39, 256), 32, 256, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 41, 300), 33, 256, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 42, -5), 34, 256, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 43, 256), 35, 256, 0);

// Batch 4: ID666 malformed text/digits/channel/emulator guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 46, 1), 36, 256, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 77, 127), 37, 256, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 78, 10), 38, 256, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 110, 128), 39, 256, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 126, 31), 40, 256, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 168, 255), 41, 256, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 169, 65), 42, 256, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 174, 47), 43, 256, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 177, 13), 44, 256, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 209, 2), 45, 256, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 210, 7), 46, 256, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 210, 55), 47, 256, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x53504330 ("SPC0" = 1397769008), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1397769008), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
