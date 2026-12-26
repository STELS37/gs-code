// SNES Satellaview BS-X (.bs) 64-byte broadcast header & checksum/complement validator (Pure-GS zero-libc S1)
// Header slice (0x00..0x3F, corresponding to 0x7FB0..0x7FEF):
//   0x10..0x1F: 16-byte printable ASCII / Shift-JIS title (non-empty)
//   0x20..0x23: 4-byte block allocation flags
//   0x24..0x25: LE16 limited_starts
//   0x26      : month (1..12)
//   0x27      : day (1..31)
//   0x28      : rom_speed_map (low nibble 0..3)
//   0x29      : program_type (0..3)
//   0x2A      : fixed_0x33 (0x33 or 0x00)
//   0x2C..0x2D: LE16 checksum_comp
//   0x2E..0x2F: LE16 checksum ((checksum + checksum_comp) & 0xFFFF == 0xFFFF)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = truncated header (< 64 bytes)
//   2  = invalid byte in title (0x10..0x1F)
//   3  = empty (all-space) title
//   4  = invalid month (not 1..12)
//   5  = invalid day (not 1..31)
//   6  = invalid rom_speed_map low nibble (not 0..3)
//   7  = invalid program_type (not 0..3)
//   8  = invalid fixed_0x33 (not 0x33 or 0x00)
//   9  = checksum complement mismatch
//   10 = byte out of range (0..255)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn title_byte_ok(b:int) -> int = ((b >= 32 && b <= 126) || (b >= 129 && b <= 159) || (b >= 161 && b <= 223) || (b >= 224 && b <= 252)) ? 1 : 0;
fn title_step_b(s:ints, b:int) -> ints = (title_byte_ok(b) == 0) ? set_err(s, 2) : ((b != 32) ? w(s, 1027, 1) : s);
fn title_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : title_step_b(s, r(s, 16 + i));

fn rng_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : ((r(s, i) < 0 || r(s, i) > 255) ? set_err(s, 10) : s);

fn chk_cksum(s:ints) -> ints = (le16(s, 44) + le16(s, 46) != 65535) ? set_err(s, 9) : set_ok(s);
fn chk_f33(s:ints) -> ints = (r(s, 42) != 51 && r(s, 42) != 0) ? set_err(s, 8) : chk_cksum(s);
fn chk_ptype(s:ints) -> ints = (r(s, 41) > 3) ? set_err(s, 7) : chk_f33(s);
fn chk_speed(s:ints) -> ints = (r(s, 40) % 16 > 3) ? set_err(s, 6) : chk_ptype(s);
fn chk_day(s:ints) -> ints = (r(s, 39) < 1 || r(s, 39) > 31) ? set_err(s, 5) : chk_speed(s);
fn chk_month(s:ints) -> ints = (r(s, 38) < 1 || r(s, 38) > 12) ? set_err(s, 4) : chk_day(s);
fn after_title(s:ints) -> ints = (r(s, 1026) == 1) ? s : ((r(s, 1027) == 0) ? set_err(s, 3) : chk_month(s));
fn after_rng(s:ints) -> ints = (r(s, 1026) == 1) ? s : after_title(iterate(title_step, 16, w(s, 1027, 0)));
fn parse_bsx(s:ints, blen:int) -> ints = (blen < 64) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) : after_rng(iterate(rng_step, 64, w(w(w(s, 1024, 0), 1025, 0), 1026, 0)));

// Seed valid 64-byte BS-X header: title="BS-X TEST       ", month=12, day=25, speed=0x20, ptype=0, f33=0x33, comp=0x1234, cksum=0xEDCB
fn fill_sp(s:ints, i:int) -> ints = w(s, 16 + i, 32);
fn seed_title(s:ints) -> ints = w(w(w(w(w(w(w(w(w(iterate(fill_sp, 16, clr_range(s, 64)), 16, 66), 17, 83), 18, 45), 19, 88), 20, 32), 21, 84), 22, 69), 23, 83), 24, 84);
fn seed_bsx(s:ints) -> ints = w(w(w(w(w(w(w(w(w(seed_title(s), 38, 12), 39, 25), 40, 32), 41, 0), 42, 51), 44, 52), 45, 18), 46, 203), 47, 237);

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_bsx(seed_bsx(s), 64), 0);
fn t01(s:ints) -> ints = rec_ok(parse_bsx(seed_bsx(s), 128), 1);
fn t02(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 42, 0), 64), 2);
fn t03(s:ints) -> ints = rec_ok(parse_bsx(w(w(seed_bsx(s), 38, 1), 39, 1), 64), 3);
fn t04(s:ints) -> ints = rec_ok(parse_bsx(w(w(seed_bsx(s), 38, 12), 39, 31), 64), 4);
fn t05(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 40, 0), 64), 5);
fn t06(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 40, 51), 64), 6);
fn t07(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 41, 1), 64), 7);
fn t08(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 41, 2), 64), 8);
fn t09(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 41, 3), 64), 9);
fn t10(s:ints) -> ints = rec_ok(parse_bsx(w(w(w(w(seed_bsx(s), 44, 0), 45, 0), 46, 255), 47, 255), 64), 10);
fn t11(s:ints) -> ints = rec_ok(parse_bsx(w(w(w(w(seed_bsx(s), 44, 255), 45, 255), 46, 0), 47, 0), 64), 11);
fn t12(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 25, 177), 64), 12);
fn t13(s:ints) -> ints = rec_ok(parse_bsx(w(seed_bsx(s), 26, 130), 64), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_bsx(seed_bsx(s), -1), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_bsx(seed_bsx(s), 0), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_bsx(seed_bsx(s), 32), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_bsx(seed_bsx(s), 63), 17, 1);
// Invalid title byte (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 16, 0), 64), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 20, 10), 64), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 25, 127), 64), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 27, 160), 64), 21, 2);
fn t22(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 31, 255), 64), 22, 2);
// Empty (all-space) title (rc=3)
fn t23(s:ints) -> ints = rec_err(parse_bsx(iterate(fill_sp, 16, seed_bsx(s)), 64), 23, 3);
// Invalid month (rc=4)
fn t24(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 38, 0), 64), 24, 4);
fn t25(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 38, 13), 64), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 38, 255), 64), 26, 4);
// Invalid day (rc=5)
fn t27(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 39, 0), 64), 27, 5);
fn t28(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 39, 32), 64), 28, 5);
fn t29(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 39, 255), 64), 29, 5);
// Invalid rom_speed_map low nibble (rc=6)
fn t30(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 40, 4), 64), 30, 6);
fn t31(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 40, 36), 64), 31, 6);
fn t32(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 40, 255), 64), 32, 6);
// Invalid program_type (rc=7)
fn t33(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 41, 4), 64), 33, 7);
fn t34(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 41, 128), 64), 34, 7);
fn t35(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 41, 255), 64), 35, 7);
// Invalid fixed_0x33 (rc=8)
fn t36(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 42, 1), 64), 36, 8);
fn t37(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 42, 52), 64), 37, 8);
fn t38(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 42, 255), 64), 38, 8);
// Checksum complement mismatch (rc=9)
fn t39(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 44, 53), 64), 39, 9);
fn t40(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 47, 238), 64), 40, 9);
fn t41(s:ints) -> ints = rec_err(parse_bsx(w(w(w(w(seed_bsx(s), 44, 0), 45, 0), 46, 0), 47, 0), 64), 41, 9);
// Byte out of range (rc=10)
fn t42(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 38, -1), 64), 42, 10);
fn t43(s:ints) -> ints = rec_err(parse_bsx(w(seed_bsx(s), 63, 256), 64), 43, 10);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1112758321);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
