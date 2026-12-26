// TI-99/4A V9T9 128-byte FIAD file header validator (Pure-GS zero-libc S1)
// Header layout (0x00..0x7F, 128 bytes):
//   0x00..0x09: 10-byte space-padded printable ASCII filename (non-empty, no control bytes)
//   0x0A..0x0B: 2-byte reserved zeros
//   0x0C      : file_status flags (0x01 PROGRAM, 0x02 INTERNAL, 0x08 PROTECTED, 0x80 VARIABLE)
//   0x0D      : records_per_sector (0..255)
//   0x0E..0x0F: BE16 sectors_allocated (1..32767, 128 + sectors * 256 <= blen)
//   0x10      : eof_offset (0..255)
//   0x11      : rec_len (0 for PROGRAM, >= 1 for non-PROGRAM)
//   0x12..0x13: LE16 level3_records
//   0x14..0x15: unused / metadata bytes (2B)
//   0x16..0x7F: 106-byte reserved zeros (strict mode)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = truncated header (< 128 bytes)
//   2  = non-printable byte in filename (0x00..0x09)
//   3  = empty or improperly space-padded filename
//   4  = non-zero reserved (0x0A..0x0B)
//   5  = unknown file_status flag bits (outside 0x8B)
//   6  = conflicting file_status flags (PROGRAM + INTERNAL/VARIABLE)
//   7  = invalid rec_len (PROGRAM != 0 or non-PROGRAM == 0)
//   8  = zero sectors_allocated
//   9  = sectors_allocated out of range or payload truncated
//   10 = non-zero reserved tail (0x16..0x7F)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn be16(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);

fn has_bit(v:int, mask:int) -> int = ((v / mask) % 2 == 1) ? 1 : 0;
fn flags_known(f:int) -> int = ((f - has_bit(f, 1) * 1 - has_bit(f, 2) * 2 - has_bit(f, 8) * 8 - has_bit(f, 128) * 128) == 0) ? 1 : 0;

// Filename check (0..9) using flat iterate; slot 1027 = saw_space
fn fn_char_ok(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn fn_step_b(s:ints, b:int) -> ints = (fn_char_ok(b) == 0) ? set_err(s, 2) : ((b == 32) ? w(s, 1027, 1) : ((r(s, 1027) == 1) ? set_err(s, 3) : s));
fn fn_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : fn_step_b(s, r(s, i));
fn chk_name(s:ints) -> ints = (r(s, 0) == 32) ? set_err(s, 3) : iterate(fn_step, 10, w(s, 1027, 0));

// Reserved tail check (0x16..0x7F = 22..127, 106 bytes)
fn tail_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : ((r(s, 22 + i) != 0) ? set_err(s, 10) : s);
fn chk_tail(s:ints) -> ints = (r(s, 1026) == 1) ? s : iterate(tail_step, 106, s);

fn finish_res(s:ints) -> ints = (r(s, 1026) == 1) ? s : set_ok(s);

fn chk_sectors(s:ints, blen:int, sec:int) -> ints = (sec == 0) ? set_err(s, 8) : ((sec >= 32768 || 128 + sec * 256 > blen) ? set_err(s, 9) : finish_res(chk_tail(s)));
fn chk_reclen(s:ints, blen:int, f:int) -> ints = (has_bit(f, 1) == 1) ? ((r(s, 17) != 0) ? set_err(s, 7) : chk_sectors(s, blen, be16(s, 14))) : ((r(s, 17) == 0) ? set_err(s, 7) : chk_sectors(s, blen, be16(s, 14)));
fn chk_conflict(s:ints, blen:int, f:int) -> ints = (has_bit(f, 1) == 1 && (has_bit(f, 2) == 1 || has_bit(f, 128) == 1)) ? set_err(s, 6) : chk_reclen(s, blen, f);
fn chk_flags(s:ints, blen:int, f:int) -> ints = (flags_known(f) == 0) ? set_err(s, 5) : chk_conflict(s, blen, f);
fn chk_rsv(s:ints, blen:int) -> ints = (r(s, 10) != 0 || r(s, 11) != 0) ? set_err(s, 4) : chk_flags(s, blen, r(s, 12));
fn after_name(s:ints, blen:int) -> ints = (r(s, 1026) == 1) ? s : chk_rsv(s, blen);
fn parse_v9t9(s:ints, blen:int) -> ints = (blen < 128) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) : after_name(chk_name(w(w(w(s, 1024, 0), 1025, 0), 1026, 0)), blen);

// Seed valid 128-byte V9T9 header: "TESTFILE  " (84,69,83,84,70,73,76,69,32,32)
// flags=0x80 (VARIABLE), rps=3, sectors=1, eof=0, reclen=80, level3=1
fn seed_name(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(clr_range(s, 128), 0, 84), 1, 69), 2, 83), 3, 84), 4, 70), 5, 73), 6, 76), 7, 69), 8, 32), 9, 32);
fn seed_dv80(s:ints) -> ints = w(w(w(w(w(w(seed_name(s), 12, 128), 13, 3), 14, 0), 15, 1), 17, 80), 18, 1);
fn seed_prog(s:ints) -> ints = w(w(w(w(w(w(seed_name(s), 12, 1), 13, 0), 14, 0), 15, 1), 17, 0), 18, 0);

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_v9t9(seed_dv80(s), 384), 0);
fn t01(s:ints) -> ints = rec_ok(parse_v9t9(seed_prog(s), 384), 1);
fn t02(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_dv80(s), 12, 0), 384), 2);
fn t03(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_dv80(s), 12, 2), 384), 3);
fn t04(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_dv80(s), 12, 130), 384), 4);
fn t05(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_dv80(s), 12, 138), 384), 5);
fn t06(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_prog(s), 12, 9), 384), 6);
fn t07(s:ints) -> ints = rec_ok(parse_v9t9(w(w(seed_dv80(s), 8, 49), 9, 65), 384), 7);
fn t08(s:ints) -> ints = rec_ok(parse_v9t9(w(w(w(w(w(w(w(w(seed_dv80(s), 1, 32), 2, 32), 3, 32), 4, 32), 5, 32), 6, 32), 7, 32), 8, 32), 384), 8);
fn t09(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_dv80(s), 15, 2), 640), 9);
fn t10(s:ints) -> ints = rec_ok(parse_v9t9(w(w(seed_dv80(s), 14, 1), 15, 0), 65664), 10);
fn t11(s:ints) -> ints = rec_ok(parse_v9t9(w(w(seed_dv80(s), 14, 127), 15, 255), 8388480), 11);
fn t12(s:ints) -> ints = rec_ok(parse_v9t9(w(w(seed_dv80(s), 20, 255), 21, 170), 384), 12);
fn t13(s:ints) -> ints = rec_ok(parse_v9t9(w(seed_dv80(s), 16, 255), 512), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_v9t9(seed_dv80(s), -1), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_v9t9(seed_dv80(s), 0), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_v9t9(seed_dv80(s), 64), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_v9t9(seed_dv80(s), 127), 17, 1);
// Bad filename char (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 0, 0), 384), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 3, 10), 384), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 7, 127), 384), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 9, 255), 384), 21, 2);
// Empty / bad space padding (rc=3)
fn t22(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 0, 32), 384), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 9, 65), 384), 23, 3);
fn t24(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 4, 32), 384), 24, 3);
// Non-zero header reserved 0x0A..0x0B (rc=4)
fn t25(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 10, 1), 384), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 11, 255), 384), 26, 4);
// Unknown file_status flag bits (rc=5)
fn t27(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 12, 4), 384), 27, 5);
fn t28(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 12, 16), 384), 28, 5);
fn t29(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 12, 64), 384), 29, 5);
fn t30(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 12, 255), 384), 30, 5);
// Conflicting file_status flags (rc=6)
fn t31(s:ints) -> ints = rec_err(parse_v9t9(w(seed_prog(s), 12, 3), 384), 31, 6);
fn t32(s:ints) -> ints = rec_err(parse_v9t9(w(seed_prog(s), 12, 129), 384), 32, 6);
fn t33(s:ints) -> ints = rec_err(parse_v9t9(w(seed_prog(s), 12, 131), 384), 33, 6);
// Invalid rec_len (rc=7)
fn t34(s:ints) -> ints = rec_err(parse_v9t9(w(seed_prog(s), 17, 1), 384), 34, 7);
fn t35(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 17, 0), 384), 35, 7);
// Zero sectors_allocated (rc=8)
fn t36(s:ints) -> ints = rec_err(parse_v9t9(w(w(seed_dv80(s), 14, 0), 15, 0), 384), 36, 8);
// Sectors out of range / payload truncated (rc=9)
fn t37(s:ints) -> ints = rec_err(parse_v9t9(w(w(seed_dv80(s), 14, 128), 15, 0), 16777216), 37, 9);
fn t38(s:ints) -> ints = rec_err(parse_v9t9(w(w(seed_dv80(s), 14, 255), 15, 255), 33554432), 38, 9);
fn t39(s:ints) -> ints = rec_err(parse_v9t9(seed_dv80(s), 383), 39, 9);
fn t40(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 15, 2), 639), 40, 9);
// Non-zero reserved tail 0x16..0x7F (rc=10)
fn t41(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 22, 1), 384), 41, 10);
fn t42(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 64, 42), 384), 42, 10);
fn t43(s:ints) -> ints = rec_err(parse_v9t9(w(seed_dv80(s), 127, 255), 384), 43, 10);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1446597689);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
