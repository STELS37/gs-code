// Mega Duck / Cougar Boy (.bin) SM83 32-byte cartridge header (0x00..0x1F),
// entry stub, ROM/mapper/flags descriptor, ASCII label & 16-bit checksum validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated header (< 32 bytes)
//   2 = header byte out of range (0..255)
//   3 = bad entry opcode (expected 0xC3 JP or 0x00 0xC3 NOP+JP)
//   4 = OOB entry target (expected LE16 in 0x0000..0x7FFF)
//   5 = invalid rom_size_kb (expected 32, 64, 128, or 256)
//   6 = unknown mapper_code (expected 0=flat, 1=bank0, or 2=MD2)
//   7 = reserved flag bits set (flags & ~0x07 != 0)
//   8 = non-printable ASCII label byte (0x08..0x0F not in 32..126)
//   9 = 16-bit header checksum mismatch (sum of 0x00..0x1D mod 65536 != LE16 0x1E..0x1F)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

fn rng_step(s:ints, i:int) -> ints =
  (r(s, 1026) == 1) ? s : ((r(s, i) < 0 || r(s, i) > 255) ? set_err(s, 2) : s);

fn cksum_step(s:ints, i:int) -> ints =
  w(s, 1027, (r(s, 1027) + r(s, i)) % 65536);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn chk_cksum_done(s:ints) -> ints =
  (r(s, 1027) != le16(s, 30)) ? set_err(s, 9) : set_ok(s);

fn chk_cksum(s:ints) -> ints =
  chk_cksum_done(iterate(cksum_step, 30, w(s, 1027, 0)));

fn lbl_step(s:ints, i:int) -> ints =
  (r(s, 1026) == 1) ? s : ((r(s, 8 + i) < 32 || r(s, 8 + i) > 126) ? set_err(s, 8) : s);

fn after_lbl(s:ints) -> ints =
  (r(s, 1026) == 1) ? s : chk_cksum(s);

fn chk_lbl(s:ints) -> ints =
  after_lbl(iterate(lbl_step, 8, s));

fn chk_flags(s:ints) -> ints =
  (r(s, 6) > 7) ? set_err(s, 7) : chk_lbl(s);

fn chk_mapper(s:ints) -> ints =
  (r(s, 5) > 2) ? set_err(s, 6) : chk_flags(s);

fn size_ok(sz:int) -> int =
  (sz == 32 || sz == 64 || sz == 128 || sz == 256) ? 1 : 0;

fn chk_size(s:ints) -> ints =
  (size_ok(r(s, 4)) == 0) ? set_err(s, 5) : chk_mapper(s);

fn entry_target(s:ints) -> int =
  (r(s, 0) == 195) ? le16(s, 1) : le16(s, 2);

fn chk_target(s:ints) -> ints =
  (entry_target(s) > 32767) ? set_err(s, 4) : chk_size(s);

fn entry_ok(s:ints) -> int =
  (r(s, 0) == 195 || (r(s, 0) == 0 && r(s, 1) == 195)) ? 1 : 0;

fn chk_entry(s:ints) -> ints =
  (entry_ok(s) == 0) ? set_err(s, 3) : chk_target(s);

fn after_rng(s:ints) -> ints =
  (r(s, 1026) == 1) ? s : chk_entry(s);

fn parse_mduck(s:ints, blen:int) -> ints =
  (blen < 32) ? set_err(w(w(s, 1024, 0), 1026, 0), 1) :
  after_rng(iterate(rng_step, 32, w(w(w(s, 1024, 0), 1025, 0), 1026, 0)));

// Helpers to build valid 32-byte Mega Duck headers with auto-computed LE16 checksum
fn fix_ck_lo(s:ints) -> ints = w(s, 30, r(s, 1027) % 256);
fn fix_ck_hi(s:ints) -> ints = w(s, 31, r(s, 1027) / 256);
fn fix_ck_done(s:ints) -> ints = fix_ck_hi(fix_ck_lo(s));
fn fix_ck(s:ints) -> ints = fix_ck_done(iterate(cksum_step, 30, w(s, 1027, 0)));
fn bump_ck(s:ints, delta:int) -> ints = w(s, 30, (r(s, 30) + delta) % 256);

fn put_lbl_a(s:ints) -> ints = w(w(w(w(s, 8, 77), 9, 69), 10, 71), 11, 65);
fn put_lbl_b(s:ints) -> ints = w(w(w(w(s, 12, 68), 13, 85), 14, 67), 15, 75);
fn put_base(s:ints) -> ints =
  w(w(w(w(w(w(put_lbl_b(put_lbl_a(clr_range(s, 32))), 0, 195), 1, 0), 2, 1), 4, 32), 5, 0), 6, 0);

fn seed_md(s:ints) -> ints = fix_ck(put_base(s));
fn seed_nopjp(s:ints) -> ints = fix_ck(w(w(w(w(put_base(s), 0, 0), 1, 195), 2, 0), 3, 2));

fn rec_ok(s:ints, tid:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);

fn rec_err(s:ints, tid:int, rc:int) -> ints =
  w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_mduck(seed_md(s), 32), 0);
fn t01(s:ints) -> ints = rec_ok(parse_mduck(seed_md(s), 32768), 1);
fn t02(s:ints) -> ints = rec_ok(parse_mduck(seed_nopjp(s), 32), 2);
fn t03(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(w(put_base(s), 1, 255), 2, 127)), 32), 3);
fn t04(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(w(put_base(s), 1, 0), 2, 0)), 32), 4);
fn t05(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 4, 64)), 32), 5);
fn t06(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 4, 128)), 32), 6);
fn t07_fix(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 4, 128)), 64), 7);
fn t08(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 5, 1)), 32), 8);
fn t09(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 5, 2)), 32), 9);
fn t10(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 6, 1)), 32), 10);
fn t11(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 6, 7)), 32), 11);
fn t12(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(w(put_base(s), 8, 32), 15, 126)), 32), 12);
fn t13(s:ints) -> ints = rec_ok(parse_mduck(fix_ck(w(put_base(s), 20, 255)), 32), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_mduck(seed_md(s), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_mduck(seed_md(s), 1), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_mduck(seed_md(s), 31), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_mduck(seed_md(s), -1), 17, 1);
// Byte out of range (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_mduck(w(seed_md(s), 0, 256), 32), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_mduck(w(seed_md(s), 4, -1), 32), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_mduck(w(seed_md(s), 12, 300), 32), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_mduck(w(seed_md(s), 31, -2), 32), 21, 2);
// Bad entry opcode (rc=3)
fn t22(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(w(put_base(s), 0, 0), 1, 0)), 32), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 0, 201)), 32), 23, 3);
fn t24(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 0, 255)), 32), 24, 3);
fn t25(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(w(put_base(s), 0, 0), 1, 1)), 32), 25, 3);
// OOB entry target (rc=4)
fn t26(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(w(put_base(s), 1, 0), 2, 128)), 32), 26, 4);
fn t27(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(w(put_base(s), 1, 255), 2, 255)), 32), 27, 4);
fn t28(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(w(w(w(put_base(s), 0, 0), 1, 195), 2, 0), 3, 128)), 32), 28, 4);
// Invalid rom_size_kb (rc=5)
fn t29(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 4, 0)), 32), 29, 5);
fn t30(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 4, 16)), 32), 30, 5);
fn t31(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 4, 48)), 32), 31, 5);
fn t32(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 4, 96)), 32), 32, 5);
fn t33(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 4, 255)), 32), 33, 5);
// Unknown mapper_code (rc=6)
fn t34(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 5, 3)), 32), 34, 6);
fn t35(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 5, 255)), 32), 35, 6);
// Reserved flag bits set (rc=7)
fn t36(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 6, 8)), 32), 36, 7);
fn t37(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 6, 255)), 32), 37, 7);
// Non-printable ASCII label byte (rc=8)
fn t38(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 8, 31)), 32), 38, 8);
fn t39(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 15, 127)), 32), 39, 8);
fn t40(s:ints) -> ints = rec_err(parse_mduck(fix_ck(w(put_base(s), 10, 0)), 32), 40, 8);
// Checksum mismatch (rc=9)
fn t41(s:ints) -> ints = rec_err(parse_mduck(bump_ck(seed_md(s), 1), 32), 41, 9);
fn t42(s:ints) -> ints = rec_err(parse_mduck(bump_ck(seed_md(s), 128), 32), 42, 9);
fn t43(s:ints) -> ints = rec_err(parse_mduck(w(seed_md(s), 20, 1), 32), 43, 9);

fn rb1(s:ints) -> ints = t07_fix(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1296323915);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
