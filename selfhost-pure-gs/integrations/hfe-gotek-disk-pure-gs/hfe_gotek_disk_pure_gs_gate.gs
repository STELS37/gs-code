// HxC Floppy Emulator / Gotek (.hfe) 512-byte header & track LUT validator (Pure-GS zero-libc S1)
// Header layout (0x000..0x1FF, 512 bytes):
//   0x00..0x07: magic "HXCPICFE" (v1) or "HXCHFEV3" (v3)
//   0x08      : format_revision == 0
//   0x09      : num_tracks (1..84)
//   0x0A      : num_sides (1..2)
//   0x0B      : track_encoding (0..11)
//   0x0C..0x0D: LE16 bitrate (50..1000 kbps)
//   0x0E..0x0F: LE16 floppy_rpm (0..600)
//   0x10      : floppy_interface_mode (0..13)
//   0x11      : reserved (0 or 1)
//   0x12..0x13: LE16 track_list_offset (>= 1, in 512-byte blocks)
//   0x14      : write_allowed (0, 1, or 255/0xFF)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated (< 512 bytes)
//   2 = bad magic
//   3 = bad format_revision (!= 0)
//   4 = bad num_tracks (not 1..84)
//   5 = bad num_sides (not 1..2)
//   6 = bad track_encoding (> 11)
//   7 = bad bitrate (not 50..1000)
//   8 = bad floppy_rpm (> 600)
//   9 = bad floppy_interface_mode (> 13)
//   10 = bad reserved (> 1)
//   11 = zero track_list_offset (== 0)
//   12 = bad write_allowed (not in {0, 1, 255})

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn fail(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);

fn is_hfe_v1(s:ints) -> int = (r(s, 0) == 72 && r(s, 1) == 88 && r(s, 2) == 67 && r(s, 3) == 80 && r(s, 4) == 73 && r(s, 5) == 67 && r(s, 6) == 70 && r(s, 7) == 69) ? 1 : 0;
fn is_hfe_v3(s:ints) -> int = (r(s, 0) == 72 && r(s, 1) == 88 && r(s, 2) == 67 && r(s, 3) == 72 && r(s, 4) == 70 && r(s, 5) == 69 && r(s, 6) == 86 && r(s, 7) == 51) ? 1 : 0;

fn ok_out(s:ints, mk:int) -> ints = w(w(w(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, mk), 1027, r(s, 9)), 1028, r(s, 10)), 1029, r(s, 11)), 1030, r(s, 12) + r(s, 13) * 256), 1031, r(s, 14) + r(s, 15) * 256), 1032, r(s, 18) + r(s, 19) * 256);

fn chk_wr(s:ints, mk:int) -> ints = (r(s, 20) == 0 || r(s, 20) == 1 || r(s, 20) == 255) ? ok_out(s, mk) : fail(s, 12);
fn chk_lut(s:ints, mk:int) -> ints = (r(s, 18) + r(s, 19) * 256 < 1) ? fail(s, 11) : chk_wr(s, mk);
fn chk_rsv(s:ints, mk:int) -> ints = (r(s, 17) > 1) ? fail(s, 10) : chk_lut(s, mk);
fn chk_if(s:ints, mk:int) -> ints = (r(s, 16) > 13) ? fail(s, 9) : chk_rsv(s, mk);
fn chk_rpm(s:ints, mk:int) -> ints = (r(s, 14) + r(s, 15) * 256 > 600) ? fail(s, 8) : chk_if(s, mk);
fn chk_br(s:ints, mk:int) -> ints = (r(s, 12) + r(s, 13) * 256 < 50 || r(s, 12) + r(s, 13) * 256 > 1000) ? fail(s, 7) : chk_rpm(s, mk);
fn chk_enc(s:ints, mk:int) -> ints = (r(s, 11) > 11) ? fail(s, 6) : chk_br(s, mk);
fn chk_sides(s:ints, mk:int) -> ints = (r(s, 10) < 1 || r(s, 10) > 2) ? fail(s, 5) : chk_enc(s, mk);
fn chk_tracks(s:ints, mk:int) -> ints = (r(s, 9) < 1 || r(s, 9) > 84) ? fail(s, 4) : chk_sides(s, mk);
fn chk_rev(s:ints, mk:int) -> ints = (r(s, 8) != 0) ? fail(s, 3) : chk_tracks(s, mk);
fn chk_magic(s:ints) -> ints = (is_hfe_v1(s) == 1) ? chk_rev(s, 1) : ((is_hfe_v3(s) == 1) ? chk_rev(s, 3) : fail(s, 2));
fn parse_hfe(s:ints, blen:int) -> ints = (blen < 512) ? fail(s, 1) : chk_magic(s);

// Valid v1 "HXCPICFE", rev=0, tracks=80, sides=2, enc=0 (ISOIBM_MFM), bitrate=250 (0xFA,0x00), rpm=300 (0x2C,0x01), if=7 (IBMPC_DD), rsv=1, lut=1, wr=0xFF
fn seed_v1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 64), 0, 72), 1, 88), 2, 67), 3, 80), 4, 73), 5, 67), 6, 70), 7, 69), 9, 80), 10, 2), 12, 250), 14, 44), 15, 1), 16, 7), 17, 1), 18, 1), 20, 255), 8, 0), 11, 0);
fn seed_v3(s:ints) -> ints = w(w(w(w(w(seed_v1(s), 3, 72), 4, 70), 5, 69), 6, 86), 7, 51);

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_hfe(seed_v1(s), 512), 0);
fn t01(s:ints) -> ints = rec_ok(parse_hfe(seed_v3(s), 512), 1);
fn t02(s:ints) -> ints = rec_ok(parse_hfe(w(w(seed_v1(s), 9, 1), 10, 1), 512), 2);
fn t03(s:ints) -> ints = rec_ok(parse_hfe(w(seed_v1(s), 9, 84), 512), 3);
fn t04(s:ints) -> ints = rec_ok(parse_hfe(w(seed_v1(s), 11, 11), 512), 4);
fn t05(s:ints) -> ints = rec_ok(parse_hfe(w(w(seed_v1(s), 12, 50), 13, 0), 512), 5);
fn t06(s:ints) -> ints = rec_ok(parse_hfe(w(w(seed_v1(s), 12, 232), 13, 3), 512), 6);
fn t07(s:ints) -> ints = rec_ok(parse_hfe(w(w(seed_v1(s), 14, 0), 15, 0), 512), 7);
fn t08(s:ints) -> ints = rec_ok(parse_hfe(w(w(seed_v1(s), 14, 88), 15, 2), 512), 8);
fn t09(s:ints) -> ints = rec_ok(parse_hfe(w(seed_v1(s), 16, 0), 512), 9);
fn t10(s:ints) -> ints = rec_ok(parse_hfe(w(seed_v1(s), 16, 13), 512), 10);
fn t11(s:ints) -> ints = rec_ok(parse_hfe(w(seed_v1(s), 17, 0), 512), 11);
fn t12(s:ints) -> ints = rec_ok(parse_hfe(w(w(seed_v1(s), 18, 2), 20, 0), 1024), 12);
fn t13(s:ints) -> ints = rec_ok(parse_hfe(w(seed_v1(s), 20, 1), 512), 13);

// 30 negative tests (14..43)
// Truncation (rc=1)
fn t14(s:ints) -> ints = rec_err(parse_hfe(seed_v1(s), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_hfe(seed_v1(s), 8), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_hfe(seed_v1(s), 21), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_hfe(seed_v1(s), 511), 17, 1);
// Bad magic (rc=2)
fn t18(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 0, 71), 512), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 7, 70), 512), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_hfe(w(seed_v3(s), 7, 50), 512), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_hfe(clr_range(s, 64), 512), 21, 2);
// Bad revision (rc=3)
fn t22(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 8, 1), 512), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 8, 255), 512), 23, 3);
// Bad num_tracks (rc=4)
fn t24(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 9, 0), 512), 24, 4);
fn t25(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 9, 85), 512), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 9, 255), 512), 26, 4);
// Bad num_sides (rc=5)
fn t27(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 10, 0), 512), 27, 5);
fn t28(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 10, 3), 512), 28, 5);
// Bad track_encoding (rc=6)
fn t29(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 11, 12), 512), 29, 6);
fn t30(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 11, 255), 512), 30, 6);
// Bad bitrate (rc=7)
fn t31(s:ints) -> ints = rec_err(parse_hfe(w(w(seed_v1(s), 12, 0), 13, 0), 512), 31, 7);
fn t32(s:ints) -> ints = rec_err(parse_hfe(w(w(seed_v1(s), 12, 49), 13, 0), 512), 32, 7);
fn t33(s:ints) -> ints = rec_err(parse_hfe(w(w(seed_v1(s), 12, 233), 13, 3), 512), 33, 7);
// Bad floppy_rpm (rc=8)
fn t34(s:ints) -> ints = rec_err(parse_hfe(w(w(seed_v1(s), 14, 89), 15, 2), 512), 34, 8);
fn t35(s:ints) -> ints = rec_err(parse_hfe(w(w(seed_v1(s), 14, 255), 15, 255), 512), 35, 8);
// Bad floppy_interface_mode (rc=9)
fn t36(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 16, 14), 512), 36, 9);
fn t37(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 16, 255), 512), 37, 9);
// Bad reserved (rc=10)
fn t38(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 17, 2), 512), 38, 10);
fn t39(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 17, 255), 512), 39, 10);
// Zero track_list_offset (rc=11)
fn t40(s:ints) -> ints = rec_err(parse_hfe(w(w(seed_v1(s), 18, 0), 19, 0), 512), 40, 11);
// Bad write_allowed (rc=12)
fn t41(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 20, 2), 512), 41, 12);
fn t42(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 20, 128), 512), 42, 12);
fn t43(s:ints) -> ints = rec_err(parse_hfe(w(seed_v1(s), 20, 254), 512), 43, 12);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1212564785);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
