// KryoFlux (.raw) flux stream OOB block framing & header validator (Pure-GS zero-libc S1)
// Parses & validates KryoFlux stream blocks (flat single iterate walk, cap <= 32 blocks):
//   0x0E..0xFF: 1B flux1
//   0x00..0x07: 2B flux2
//   0x08      : 1B NOP1
//   0x09      : 2B NOP2
//   0x0A      : 3B NOP3
//   0x0B      : 1B OVL16
//   0x0C      : 3B flux3
//   0x0D      : OOB block {type, LE16 size, payload}:
//               type 0x01 StreamInfo: size == 8
//               type 0x02 Index     : size == 12
//               type 0x03 StreamEnd : size == 8
//               type 0x04 KFInfo    : size > 0, printable ASCII (0x20..0x7E or 0x00)
//               type 0x0D EOF       : size == 0x0D0D exact terminator (no trailing bytes)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = empty or negative length
//   2  = missing OOB EOF terminator
//   3  = truncated flux/NOP instruction
//   4  = truncated OOB header (< 4 bytes remaining)
//   5  = unknown OOB type
//   6  = bad OOB payload size
//   7  = OOB payload out of bounds
//   8  = non-printable ASCII in KFInfo payload
//   9  = block count cap exceeded (> 32 blocks)
//   10 = trailing bytes after OOB EOF
//   11 = byte out of range (0..255)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_range(s:ints, n:int) -> ints = iterate(clr_step, n, s);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_eof_ok(s:ints) -> ints = w(w(w(w(s, 1024, 1), 1025, 0), 1026, 1), 1034, 1);

fn kf_init(s:ints, blen:int) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, 0), 1028, blen), 1029, 0), 1030, 0), 1031, 0), 1032, 0), 1033, 0), 1034, 0);

fn adv_flux(s:ints, step:int) -> ints = w(w(w(s, 1027, r(s, 1027) + step), 1029, r(s, 1029) + 1), 1032, r(s, 1032) + 1);
fn take_flux(s:ints, step:int) -> ints = (r(s, 1027) + step > r(s, 1028)) ? set_err(s, 3) : adv_flux(s, step);

fn adv_oob(s:ints, total:int) -> ints = w(w(w(s, 1027, r(s, 1027) + total), 1029, r(s, 1029) + 1), 1033, r(s, 1033) + 1);
fn oob_fixed(s:ints, osize:int, want:int) -> ints = (osize != want) ? set_err(s, 6) : ((r(s, 1027) + 4 + osize > r(s, 1028)) ? set_err(s, 7) : adv_oob(s, 4 + osize));

fn oob_eof(s:ints, osize:int) -> ints = (osize != 3341) ? set_err(s, 6) : ((r(s, 1027) + 4 != r(s, 1028)) ? set_err(s, 10) : set_eof_ok(w(s, 1029, r(s, 1029) + 1)));

fn start_kf_scan(s:ints, osize:int) -> ints = w(w(w(w(w(s, 1027, r(s, 1027) + 4), 1029, r(s, 1029) + 1), 1030, 1), 1031, r(s, 1027) + 4 + osize), 1033, r(s, 1033) + 1);
fn oob_kf(s:ints, osize:int) -> ints = (osize < 1) ? set_err(s, 6) : ((r(s, 1027) + 4 + osize > r(s, 1028)) ? set_err(s, 7) : start_kf_scan(s, osize));

fn oob_type(s:ints, otype:int, osize:int) -> ints = (otype == 1) ? oob_fixed(s, osize, 8) : ((otype == 2) ? oob_fixed(s, osize, 12) : ((otype == 3) ? oob_fixed(s, osize, 8) : ((otype == 4) ? oob_kf(s, osize) : ((otype == 13) ? oob_eof(s, osize) : set_err(s, 5)))));

fn oob_read(s:ints, pos:int) -> ints = oob_type(s, r(s, pos + 1), r(s, pos + 2) + r(s, pos + 3) * 256);
fn handle_oob(s:ints) -> ints = (r(s, 1027) + 4 > r(s, 1028)) ? set_err(s, 4) : oob_read(s, r(s, 1027));

fn dispatch_byte(s:ints, b:int) -> ints = (b < 0 || b > 255) ? set_err(s, 11) : ((b == 13) ? handle_oob(s) : ((b >= 14) ? take_flux(s, 1) : ((b <= 7) ? take_flux(s, 2) : ((b == 8 || b == 11) ? take_flux(s, 1) : ((b == 9) ? take_flux(s, 2) : take_flux(s, 3))))));

fn dispatch_pos(s:ints) -> ints = (r(s, 1029) >= 32) ? set_err(s, 9) : ((r(s, 1027) >= r(s, 1028)) ? set_err(s, 2) : dispatch_byte(s, r(s, r(s, 1027))));

fn ascii_ok(b:int) -> int = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;
fn kf_scan_byte(s:ints, b:int) -> ints = (ascii_ok(b) == 0) ? set_err(s, 8) : w(s, 1027, r(s, 1027) + 1);
fn kf_scan_step(s:ints) -> ints = (r(s, 1027) >= r(s, 1031)) ? w(s, 1030, 0) : kf_scan_byte(s, r(s, r(s, 1027)));

fn step_active(s:ints) -> ints = (r(s, 1030) == 1) ? kf_scan_step(s) : dispatch_pos(s);
fn step_fn(s:ints, i:int) -> ints = (r(s, 1026) == 1) ? s : step_active(s);

fn parse_kf(s:ints, blen:int) -> ints = (blen <= 0) ? set_err(kf_init(s, blen), 1) : iterate(step_fn, 128, kf_init(s, blen));

// Buffer builders
fn put_eof(s:ints, off:int) -> ints = w(w(w(w(s, off, 13), off + 1, 13), off + 2, 13), off + 3, 13);
fn put_oob_hdr(s:ints, off:int, otype:int, lo:int, hi:int) -> ints = w(w(w(w(s, off, 13), off + 1, otype), off + 2, lo), off + 3, hi);
fn fill_f1(s:ints, i:int) -> ints = w(s, i, 20);
fn seed_f1_n(s:ints, n:int) -> ints = put_eof(iterate(fill_f1, n, clr_range(s, 64)), n);

// Realistic full sequence:
//   0..5  : OOB KFInfo (size=2, "OK")
//   6..17 : OOB StreamInfo (size=8)
//   18    : flux1 (20)
//   19..34: OOB Index (size=12)
//   35    : OVL16 (11)
//   36..37: flux2 (0, 0x10)
//   38..49: OOB StreamEnd (size=8)
//   50..53: OOB EOF (0x0D 0x0D 0x0D 0x0D)
fn seed_t12_a(s:ints) -> ints = w(w(put_oob_hdr(clr_range(s, 64), 0, 4, 2, 0), 4, 79), 5, 75);
fn seed_t12_b(s:ints) -> ints = w(put_oob_hdr(seed_t12_a(s), 6, 1, 8, 0), 18, 20);
fn seed_t12_c(s:ints) -> ints = w(w(w(put_oob_hdr(seed_t12_b(s), 19, 2, 12, 0), 35, 11), 36, 0), 37, 16);
fn seed_t12(s:ints) -> ints = put_eof(put_oob_hdr(seed_t12_c(s), 38, 3, 8, 0), 50);

fn rec_ok(s:ints, tid:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 1 && r(s, 1025) == 0 && r(s, 1034) == 1) ? 1 : 0);
fn rec_err(s:ints, tid:int, rc:int) -> ints = w(s, 7944 + tid, (r(s, 1024) == 0 && r(s, 1025) == rc) ? 1 : 0);

// 14 positive tests (0..13)
fn t00(s:ints) -> ints = rec_ok(parse_kf(put_eof(clr_range(s, 64), 0), 4), 0);
fn t01(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(clr_range(s, 64), 0, 14), 1), 5), 1);
fn t02(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(clr_range(s, 64), 0, 255), 1), 5), 2);
fn t03(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(w(clr_range(s, 64), 0, 0), 1, 18), 2), 6), 3);
fn t04(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(w(clr_range(s, 64), 0, 7), 1, 52), 2), 6), 4);
fn t05(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(w(w(w(w(w(clr_range(s, 64), 0, 8), 1, 9), 2, 0), 3, 10), 4, 0), 5, 0), 6), 10), 5);
fn t06(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(w(w(w(clr_range(s, 64), 0, 11), 1, 12), 2, 1), 3, 2), 4), 8), 6);
fn t07(s:ints) -> ints = rec_ok(parse_kf(put_eof(put_oob_hdr(clr_range(s, 64), 0, 1, 8, 0), 12), 16), 7);
fn t08(s:ints) -> ints = rec_ok(parse_kf(put_eof(put_oob_hdr(clr_range(s, 64), 0, 2, 12, 0), 16), 20), 8);
fn t09(s:ints) -> ints = rec_ok(parse_kf(put_eof(put_oob_hdr(clr_range(s, 64), 0, 3, 8, 0), 12), 16), 9);
fn t10(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(w(w(w(w(put_oob_hdr(clr_range(s, 64), 0, 4, 5, 0), 4, 75), 5, 70), 6, 61), 7, 49), 8, 0), 9), 13), 10);
fn t11(s:ints) -> ints = rec_ok(parse_kf(put_eof(w(w(put_oob_hdr(clr_range(s, 64), 0, 4, 2, 0), 4, 79), 5, 75), 6), 10), 11);
fn t12(s:ints) -> ints = rec_ok(parse_kf(seed_t12(s), 54), 12);
fn t13(s:ints) -> ints = rec_ok(parse_kf(seed_f1_n(s, 31), 35), 13);

// 30 negative tests (14..43)
fn t14(s:ints) -> ints = rec_err(parse_kf(clr_range(s, 64), 0), 14, 1);
fn t15(s:ints) -> ints = rec_err(parse_kf(clr_range(s, 64), -1), 15, 1);
fn t16(s:ints) -> ints = rec_err(parse_kf(w(clr_range(s, 64), 0, 20), 1), 16, 2);
fn t17(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 1, 8, 0), 12), 17, 2);
fn t18(s:ints) -> ints = rec_err(parse_kf(w(clr_range(s, 64), 0, 0), 1), 18, 3);
fn t19(s:ints) -> ints = rec_err(parse_kf(w(clr_range(s, 64), 0, 7), 1), 19, 3);
fn t20(s:ints) -> ints = rec_err(parse_kf(w(clr_range(s, 64), 0, 9), 1), 20, 3);
fn t21(s:ints) -> ints = rec_err(parse_kf(w(w(clr_range(s, 64), 0, 10), 1, 1), 2), 21, 3);
fn t22(s:ints) -> ints = rec_err(parse_kf(w(w(clr_range(s, 64), 0, 12), 1, 1), 2), 22, 3);
fn t23(s:ints) -> ints = rec_err(parse_kf(w(clr_range(s, 64), 0, 13), 1), 23, 4);
fn t24(s:ints) -> ints = rec_err(parse_kf(w(w(clr_range(s, 64), 0, 13), 1, 1), 2), 24, 4);
fn t25(s:ints) -> ints = rec_err(parse_kf(w(w(w(clr_range(s, 64), 0, 13), 1, 1), 2, 8), 3), 25, 4);
fn t26(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 0, 0, 0), 4), 26, 5);
fn t27(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 5, 0, 0), 4), 27, 5);
fn t28(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 255, 0, 0), 4), 28, 5);
fn t29(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 1, 7, 0), 11), 29, 6);
fn t30(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 1, 9, 0), 13), 30, 6);
fn t31(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 2, 11, 0), 15), 31, 6);
fn t32(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 2, 13, 0), 17), 32, 6);
fn t33(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 3, 0, 0), 4), 33, 6);
fn t34(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 3, 12, 0), 16), 34, 6);
fn t35(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 4, 0, 0), 4), 35, 6);
fn t36(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 13, 12, 13), 4), 36, 6);
fn t37(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 13, 0, 0), 4), 37, 6);
fn t38(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 1, 8, 0), 11), 38, 7);
fn t39(s:ints) -> ints = rec_err(parse_kf(put_oob_hdr(clr_range(s, 64), 0, 2, 12, 0), 15), 39, 7);
fn t40(s:ints) -> ints = rec_err(parse_kf(put_eof(w(put_oob_hdr(clr_range(s, 64), 0, 4, 1, 0), 4, 1), 5), 9), 40, 8);
fn t41(s:ints) -> ints = rec_err(parse_kf(put_eof(w(put_oob_hdr(clr_range(s, 64), 0, 4, 1, 0), 4, 127), 5), 9), 41, 8);
fn t42(s:ints) -> ints = rec_err(parse_kf(seed_f1_n(s, 32), 36), 42, 9);
fn t43(s:ints) -> ints = rec_err(parse_kf(w(put_eof(clr_range(s, 64), 0), 4, 20), 5), 43, 10);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints = w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 1), 7941, 1), 7942, 1);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1262899761);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
