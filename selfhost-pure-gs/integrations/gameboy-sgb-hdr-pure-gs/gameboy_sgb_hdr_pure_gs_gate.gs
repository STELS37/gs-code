// Game Boy / Super Game Boy (0x0100..0x014F -> 0x00..0x4F) 80-byte cartridge header,
// exact 48-byte Nintendo logo & complement checksum validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = truncated header (< 80 bytes)
//   2  = byte out of range (0..255)
//   3  = Nintendo logo mismatch (0x04..0x33)
//   4  = invalid title byte (0x34..0x42: NUL or uppercase ASCII / space / digit / '-')
//   5  = invalid cgb_flag (0x43: not in {0x00, 0x80, 0xC0} or uppercase ASCII / space / digit / '-')
//   6  = invalid sgb_flag (0x46: not in {0x00, 0x03})
//   7  = invalid rom_size_code (0x48: > 8)
//   8  = invalid ram_size_code (0x49: > 5)
//   9  = invalid dest_code (0x4A: not in {0x00, 0x01})
//   10 = header complement checksum mismatch (0x4D)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

// Official 48-byte Nintendo logo (shallow 4-way lookup buckets)
fn lg0(i:int) -> int = (i == 0) ? 206 : ((i == 1) ? 237 : 102);
fn lg1(i:int) -> int = (i == 4) ? 204 : ((i == 5) ? 13 : ((i == 6) ? 0 : 11));
fn lg2(i:int) -> int = (i == 8) ? 3 : ((i == 9) ? 115 : ((i == 10) ? 0 : 131));
fn lg3(i:int) -> int = (i == 13) ? 12 : ((i == 15) ? 13 : 0);
fn lg4(i:int) -> int = (i == 16) ? 0 : ((i == 17) ? 8 : ((i == 18) ? 17 : 31));
fn lg5(i:int) -> int = (i == 20) ? 136 : ((i == 21) ? 137 : ((i == 22) ? 0 : 14));
fn lg6(i:int) -> int = (i == 24) ? 220 : ((i == 25) ? 204 : ((i == 26) ? 110 : 230));
fn lg7(i:int) -> int = (i == 30) ? 217 : ((i == 31) ? 153 : 221);
fn lg8(i:int) -> int = (i == 34) ? 103 : ((i == 35) ? 99 : 187);
fn lg9(i:int) -> int = (i == 36) ? 110 : ((i == 37) ? 14 : ((i == 38) ? 236 : 204));
fn lg10(i:int) -> int = (i == 40) ? 221 : ((i == 41) ? 220 : ((i == 42) ? 153 : 159));
fn lg11(i:int) -> int = (i == 44) ? 187 : ((i == 45) ? 185 : ((i == 46) ? 51 : 62));

fn lq0(i:int) -> int = (i < 8) ? ((i < 4) ? lg0(i) : lg1(i)) : ((i < 12) ? lg2(i) : lg3(i));
fn lq1(i:int) -> int = (i < 24) ? ((i < 20) ? lg4(i) : lg5(i)) : ((i < 28) ? lg6(i) : lg7(i));
fn lq2(i:int) -> int = (i < 40) ? ((i < 36) ? lg8(i) : lg9(i)) : ((i < 44) ? lg10(i) : lg11(i));
fn logo_byte(i:int) -> int = (i < 16) ? lq0(i) : ((i < 32) ? lq1(i) : lq2(i));

fn rng_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : ((r(s, i) < 0 || r(s, i) > 255) ? set_err(s, 2) : s);
fn logo_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : ((r(s, 4 + i) != logo_byte(i)) ? set_err(s, 3) : s);

fn title_ok(b:int) -> int = (b == 0 || b == 32 || b == 45 || (b >= 48 && b <= 57) || (b >= 65 && b <= 90)) ? 1 : 0;
fn title_step(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : ((title_ok(r(s, 52 + i)) == 0) ? set_err(s, 4) : s);

fn cksum_step(s:ints, i:int) -> ints = w(s, 1027, (r(s, 1027) - r(s, 52 + i) - 1 + 512) % 256);
fn chk_cksum(s:ints) -> ints = (r(s, 1027) != r(s, 77)) ? set_err(s, 10) : set_ok(s);
fn run_cksum(s:ints) -> ints = chk_cksum(iterate(cksum_step, 25, w(s, 1027, 0)));

fn chk_dest(s:ints) -> ints = (r(s, 74) != 0 && r(s, 74) != 1) ? set_err(s, 9) : run_cksum(s);
fn chk_ram(s:ints) -> ints = (r(s, 73) > 5) ? set_err(s, 8) : chk_dest(s);
fn chk_rom(s:ints) -> ints = (r(s, 72) > 8) ? set_err(s, 7) : chk_ram(s);
fn chk_sgb(s:ints) -> ints = (r(s, 70) != 0 && r(s, 70) != 3) ? set_err(s, 6) : chk_rom(s);
fn chk_cgb(s:ints) -> ints = (r(s, 67) != 128 && r(s, 67) != 192 && title_ok(r(s, 67)) == 0) ? set_err(s, 5) : chk_sgb(s);
fn after_title(s:ints) -> ints = (r(s, 1026) == 1) ? s : chk_cgb(s);
fn after_logo(s:ints) -> ints = (r(s, 1026) == 1) ? s : after_title(iterate(title_step, 15, s));
fn after_rng(s:ints) -> ints = (r(s, 1026) == 1) ? s : after_logo(iterate(logo_step, 48, s));
fn parse_gbsgb(s:ints, blen:int) -> ints = (blen < 80) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) : after_rng(iterate(rng_step, 80, w(w(w(s, 1024, 0), 1025, 0), 1026, 0)));

// Helpers to build valid headers with auto-computed complement checksum at 0x4D (77)
fn put_logo_step(s:ints, i:int) -> ints = w(s, 4 + i, logo_byte(i));
fn recompute_ck_done(s:ints) -> ints = w(s, 77, r(s, 1027));
fn recompute_ck(s:ints) -> ints = recompute_ck_done(iterate(cksum_step, 25, w(s, 1027, 0)));
fn seed_base(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(iterate(put_logo_step, 48, clr_range(s, 80)), 1, 195), 2, 80), 3, 1), 52, 83), 53, 71), 54, 66), 55, 45), 56, 84), 57, 69), 58, 83);
fn seed_gb(s:ints) -> ints = recompute_ck(w(w(w(w(w(w(w(seed_base(s), 59, 84), 67, 0), 70, 3), 71, 1), 72, 1), 73, 2), 74, 0));
fn fix_ck(s:ints) -> ints = recompute_ck(s);
fn bump_ck(s:ints, delta:int) -> ints = w(s, 77, (r(s, 77) + delta) % 256);

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_gbsgb(seed_gb(s), 80), 0);
fn t01(s:ints) -> ints = rec_ok(parse_gbsgb(seed_gb(s), 160), 1);
fn t02(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 70, 0)), 80), 2);
fn t03(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 67, 128)), 80), 3);
fn t04(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 67, 192)), 80), 4);
fn t05(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 67, 65)), 80), 5);
fn t06(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 72, 0)), 80), 6);
fn t07(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 72, 8)), 80), 7);
fn t08(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 73, 0)), 80), 8);
fn t09(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 73, 5)), 80), 9);
fn t10(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 74, 1)), 80), 10);
fn t11(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(seed_gb(s), 71, 255)), 80), 11);
fn t12(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(w(seed_gb(s), 60, 32), 61, 57)), 80), 12);
fn t13(s:ints) -> ints = rec_ok(parse_gbsgb(fix_ck(w(w(seed_gb(s), 75, 51), 76, 1)), 80), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_gbsgb(seed_gb(s), -1), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_gbsgb(seed_gb(s), 0), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_gbsgb(seed_gb(s), 48), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_gbsgb(seed_gb(s), 79), 17, 1);
// Byte out of range (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 0, -1), 80), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 79, 256), 80), 19, 2);
// Logo mismatch (rc=3)
fn t20(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 4, 207), 80), 20, 3);
fn t21(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 20, 1), 80), 21, 3);
fn t22(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 51, 63), 80), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 35, 255), 80), 23, 3);
// Invalid title byte (rc=4)
fn t24(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 52, 97)), 80), 24, 4);
fn t25(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 55, 10)), 80), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 66, 127)), 80), 26, 4);
// Invalid cgb_flag (rc=5)
fn t27(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 67, 1)), 80), 27, 5);
fn t28(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 67, 129)), 80), 28, 5);
fn t29(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 67, 255)), 80), 29, 5);
// Invalid sgb_flag (rc=6)
fn t30(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 70, 1)), 80), 30, 6);
fn t31(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 70, 2)), 80), 31, 6);
fn t32(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 70, 255)), 80), 32, 6);
// Invalid rom_size_code (rc=7)
fn t33(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 72, 9)), 80), 33, 7);
fn t34(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 72, 82)), 80), 34, 7);
fn t35(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 72, 255)), 80), 35, 7);
// Invalid ram_size_code (rc=8)
fn t36(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 73, 6)), 80), 36, 8);
fn t37(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 73, 255)), 80), 37, 8);
// Invalid dest_code (rc=9)
fn t38(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 74, 2)), 80), 38, 9);
fn t39(s:ints) -> ints = rec_err(parse_gbsgb(fix_ck(w(seed_gb(s), 74, 255)), 80), 39, 9);
// Complement checksum mismatch (rc=10)
fn t40(s:ints) -> ints = rec_err(parse_gbsgb(bump_ck(seed_gb(s), 1), 80), 40, 10);
fn t41(s:ints) -> ints = rec_err(parse_gbsgb(bump_ck(seed_gb(s), 128), 80), 41, 10);
fn t42(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 71, 2), 80), 42, 10);
fn t43(s:ints) -> ints = rec_err(parse_gbsgb(w(seed_gb(s), 76, 5), 80), 43, 10);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1397178929);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
