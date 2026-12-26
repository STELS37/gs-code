// ColecoVision (.col) ROM header & restart-vector table validator (Pure-GS zero-libc S1)
// Header layout (>= 36 bytes / 0x24):
//   0x00..0x01: magic (0xAA 0x55 standard BIOS title, or 0x55 0xAA test/skip-title)
//   0x02..0x03: LE16 local_sprite_tbl
//   0x04..0x05: LE16 sprite_order_tbl
//   0x06..0x07: LE16 work_area
//   0x08..0x09: LE16 controller_map
//   0x0A..0x0B: LE16 start_game_addr (must be in 0x8000..0xFFFF)
//   0x0C..0x1D: 6 Z80 RST vector slots (3 bytes each: 0x0C,0x0F,0x12,0x15,0x18,0x1B)
//   0x1E..0x20: IRQ (RST 38h) vector slot (3 bytes)
//   0x21..0x23: nmi_vector slot (3 bytes)
//   0x24..    : optional printable ASCII "NAME/AUTHOR/YEAR" title string (NUL-terminated or EOF)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated (< 36 bytes)
//   2 = bad magic (neither 0xAA 0x55 nor 0x55 0xAA)
//   3 = start_game_addr out of ROM range (not in 0x8000..0xFFFF)
//   4 = invalid RST / IRQ / NMI vector slot opcode (allowed: 0x00, 0xC3, 0xC9)
//   5 = invalid title (non-printable ASCII or bad slash-delimited NAME/AUTHOR/YEAR)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn valid_op(op:int) -> int = (op == 0 || op == 195 || op == 201) ? 1 : 0;
fn is_printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn fail(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);

fn title_inc_seg(s:ints) -> ints = w(w(s, 1036 + r(s, 1035), r(s, 1036 + r(s, 1035)) + 1), 1033, r(s, 1033) + 1);
fn title_slash(s:ints) -> ints = (r(s, 1034) >= 2) ? w(s, 1032, 1) : w(w(w(s, 1034, r(s, 1034) + 1), 1035, r(s, 1035) + 1), 1033, r(s, 1033) + 1);
fn title_non_nul(s:ints, b:int) -> ints = (is_printable(b) == 0) ? w(s, 1032, 1) : ((b == 47) ? title_slash(s) : title_inc_seg(s));
fn title_byte(s:ints, b:int) -> ints = (b == 0) ? w(s, 1031, 1) : title_non_nul(s, b);
fn title_step(s:ints, i:int) -> ints = (r(s, 1031) != 0 || r(s, 1032) != 0) ? s : ((36 + i >= r(s, 1030)) ? w(s, 1031, 1) : title_byte(s, r(s, 36 + i)));

fn title_init(s:ints, blen:int) -> ints = w(w(w(w(w(w(w(w(w(s, 1030, blen), 1031, 0), 1032, 0), 1033, 0), 1034, 0), 1035, 0), 1036, 0), 1037, 0), 1038, 0);
fn bad_slashes_val(tlen:int, slashes:int, seg0:int, seg1:int, seg2:int) -> int = (tlen == 0) ? 0 : ((slashes == 2 && seg0 > 0 && seg1 > 0 && seg2 > 0) ? 0 : ((slashes == 0 && seg0 > 0) ? 0 : 1));
fn title_ok(s:ints, mk:int) -> ints = w(w(w(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, mk), 1027, r(s, 10) + r(s, 11) * 256), 1028, r(s, 1033)), 1029, r(s, 1034)), 1040, r(s, 2) + r(s, 3) * 256), 1041, r(s, 4) + r(s, 5) * 256), 1042, r(s, 34) + r(s, 35) * 256);
fn title_finish(s:ints, mk:int) -> ints = (r(s, 1032) != 0 || bad_slashes_val(r(s, 1033), r(s, 1034), r(s, 1036), r(s, 1037), r(s, 1038)) != 0) ? fail(s, 5) : title_ok(s, mk);
fn chk_title(s:ints, blen:int, mk:int) -> ints = title_finish(iterate(title_step, 92, title_init(s, blen)), mk);

fn chk_vecs(s:ints, blen:int, mk:int) -> ints = (valid_op(r(s, 12)) + valid_op(r(s, 15)) + valid_op(r(s, 18)) + valid_op(r(s, 21)) + valid_op(r(s, 24)) + valid_op(r(s, 27)) + valid_op(r(s, 30)) + valid_op(r(s, 33)) < 8) ? fail(s, 4) : chk_title(s, blen, mk);
fn chk_start(s:ints, blen:int, mk:int) -> ints = (r(s, 10) + r(s, 11) * 256 < 32768 || r(s, 10) + r(s, 11) * 256 > 65535) ? fail(s, 3) : chk_vecs(s, blen, mk);
fn chk_magic(s:ints, blen:int) -> ints = (r(s, 0) == 170 && r(s, 1) == 85) ? chk_start(s, blen, 1) : ((r(s, 0) == 85 && r(s, 1) == 170) ? chk_start(s, blen, 2) : fail(s, 2));
fn parse_col(s:ints, blen:int) -> ints = (blen < 36) ? fail(s, 1) : chk_magic(s, blen);

fn seed_std(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 128), 0, 170), 1, 85), 3, 112), 5, 113), 7, 114), 9, 115), 10, 36), 11, 128), 12, 195), 14, 129), 15, 195), 17, 129), 18, 201), 21, 0), 24, 195), 26, 130), 27, 201), 30, 201), 33, 195), 35, 130);
fn seed_title(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 36, 71), 37, 65), 38, 77), 39, 69), 40, 47), 41, 68), 42, 69), 43, 86), 44, 47), 45, 49), 46, 57), 47, 56), 48, 51), 49, 0);

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

fn t00(s:ints) -> ints = rec_ok(parse_col(seed_std(s), 36), 0);
fn t01(s:ints) -> ints = rec_ok(parse_col(w(w(seed_std(s), 0, 85), 1, 170), 36), 1);
fn t02(s:ints) -> ints = rec_ok(parse_col(seed_title(seed_std(s)), 50), 2);
fn t03(s:ints) -> ints = rec_ok(parse_col(seed_title(seed_std(s)), 49), 3);
fn t04(s:ints) -> ints = rec_ok(parse_col(w(w(seed_std(s), 10, 0), 11, 128), 36), 4);
fn t05(s:ints) -> ints = rec_ok(parse_col(w(w(seed_std(s), 10, 255), 11, 255), 36), 5);
fn t06(s:ints) -> ints = rec_ok(parse_col(w(w(w(w(w(w(w(w(seed_std(s), 12, 0), 15, 0), 18, 0), 21, 0), 24, 0), 27, 0), 30, 0), 33, 0), 36), 6);
fn t07(s:ints) -> ints = rec_ok(parse_col(w(w(w(w(w(w(w(w(seed_std(s), 12, 201), 15, 201), 18, 201), 21, 201), 24, 201), 27, 201), 30, 201), 33, 201), 36), 7);
fn t08(s:ints) -> ints = rec_ok(parse_col(w(w(w(w(w(w(w(w(seed_std(s), 12, 195), 15, 195), 18, 195), 21, 195), 24, 195), 27, 195), 30, 195), 33, 195), 36), 8);
fn t09(s:ints) -> ints = rec_ok(parse_col(w(seed_std(s), 36, 0), 37), 9);
fn t10(s:ints) -> ints = rec_ok(parse_col(w(w(w(w(w(seed_std(s), 36, 80), 37, 79), 38, 78), 39, 71), 40, 0), 41), 10);
fn t11(s:ints) -> ints = rec_ok(parse_col(w(w(seed_title(seed_std(s)), 0, 85), 1, 170), 50), 11);
fn t12(s:ints) -> ints = rec_ok(parse_col(w(seed_title(seed_std(s)), 37, 32), 50), 12);
fn t13(s:ints) -> ints = rec_ok(parse_col(seed_title(seed_std(s)), 128), 13);

fn t14(s:ints) -> ints = rec_err(parse_col(seed_std(s), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_col(seed_std(s), 1), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_col(seed_std(s), 11), 16, 1);
fn t17(s:ints) -> ints = rec_err(parse_col(seed_std(s), 35), 17, 1);
fn t18(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 0, 0), 1, 0), 36), 18, 2);
fn t19(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 0, 170), 1, 170), 36), 19, 2);
fn t20(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 0, 85), 1, 85), 36), 20, 2);
fn t21(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 0, 255), 1, 255), 36), 21, 2);
fn t22(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 1, 84), 36), 22, 2);
fn t23(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 0, 84), 1, 170), 36), 23, 2);
fn t24(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 10, 0), 11, 0), 36), 24, 3);
fn t25(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 10, 255), 11, 127), 36), 25, 3);
fn t26(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 10, 0), 11, 112), 36), 26, 3);
fn t27(s:ints) -> ints = rec_err(parse_col(w(w(seed_std(s), 10, 52), 11, 18), 36), 27, 3);
fn t28(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 12, 255), 36), 28, 4);
fn t29(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 15, 1), 36), 29, 4);
fn t30(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 18, 205), 36), 30, 4);
fn t31(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 21, 118), 36), 31, 4);
fn t32(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 24, 24), 36), 32, 4);
fn t33(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 27, 194), 36), 33, 4);
fn t34(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 30, 254), 36), 34, 4);
fn t35(s:ints) -> ints = rec_err(parse_col(w(seed_std(s), 33, 196), 36), 35, 4);
fn t36(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 37, 7), 50), 36, 5);
fn t37(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 38, 31), 50), 37, 5);
fn t38(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 39, 127), 50), 38, 5);
fn t39(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 40, 128), 50), 39, 5);
fn t40(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 42, 47), 50), 40, 5);
fn t41(s:ints) -> ints = rec_err(parse_col(w(w(w(w(seed_title(seed_std(s)), 36, 47), 37, 68), 38, 47), 39, 49), 41), 41, 5);
fn t42(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 41, 47), 50), 42, 5);
fn t43(s:ints) -> ints = rec_err(parse_col(w(seed_title(seed_std(s)), 44, 0), 45), 43, 5);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1129270321);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
