// HP-UX PA-RISC SOM executable 128-byte header validator
// (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated header (buf_len < 128)
//   2 = invalid system_id (not 0x020B, 0x0210, 0x0214)
//   3 = invalid a_magic (not 0x0106, 0x0107, 0x0108, 0x010B, 0x010D, 0x010E)
//   4 = invalid version_id (not 85082112 or 87102412)
//   5 = file_length bit-31 overflow, < 128, or > buf_len
//   6 = space table OOB or overflow (space_location + space_total * 36 > file_length)
//   7 = subspace table OOB or overflow (subspace_location + subspace_total * 40 > file_length)
//   8 = som_checksum mismatch (16-bit split XOR over first 31 BE32 words)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16(s:ints, i:int) -> int = r(s, i) * 256 + r(s, i + 1);
fn be32_hi_neg(s:ints, i:int) -> int = ((r(s, i) & 128) != 0) ? 1 : 0;
fn be32_s(s:ints, i:int) -> int =
  r(s, i) * 16777216 + r(s, i + 1) * 65536 + r(s, i + 2) * 256 + r(s, i + 3);

fn sys_ok(id:int) -> int = (id == 523 || id == 528 || id == 532) ? 1 : 0;
fn mag_ok(m:int) -> int =
  (m == 262 || m == 263 || m == 264 || m == 267 || m == 269 || m == 270) ? 1 : 0;
fn ver_ok(s:ints) -> int =
  (be32_hi_neg(s, 4) == 0 && (be32_s(s, 4) == 85082112 || be32_s(s, 4) == 87102412)) ? 1 : 0;

fn set_err(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);
fn set_ok(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);

// 16-bit split XOR checksum over first 31 BE32 words (bytes 0..123)
// Accumulators: 1026 = hi16, 1027 = lo16
fn xsum_step(s:ints, i:int) -> ints =
  w(w(s, 1026, r(s, 1026) ^ be16(s, i * 4)), 1027, r(s, 1027) ^ be16(s, i * 4 + 2));

fn calc_xsum(s:ints) -> ints =
  iterate(xsum_step, 31, w(w(s, 1026, 0), 1027, 0));

fn stamp_xsum(s:ints) -> ints =
  w(w(w(w(calc_xsum(s), 124, r(calc_xsum(s), 1026) / 256), 125, r(calc_xsum(s), 1026) & 255),
      126, r(calc_xsum(s), 1027) / 256), 127, r(calc_xsum(s), 1027) & 255);

fn check_xsum(s:ints) -> ints =
  (r(s, 1026) == be16(s, 124) && r(s, 1027) == be16(s, 126)) ? set_ok(s) : set_err(s, 8);

fn check_sub(s:ints, fl:int) -> ints =
  (be32_hi_neg(s, 80) != 0 || be32_hi_neg(s, 84) != 0) ? set_err(s, 7) :
  (be32_s(s, 84) > 1000) ? set_err(s, 7) :
  (be32_s(s, 80) > fl || be32_s(s, 84) * 40 > (fl - be32_s(s, 80))) ? set_err(s, 7) :
  check_xsum(calc_xsum(s));

fn check_space(s:ints, fl:int) -> ints =
  (be32_hi_neg(s, 72) != 0 || be32_hi_neg(s, 76) != 0) ? set_err(s, 6) :
  (be32_s(s, 76) > 1000) ? set_err(s, 6) :
  (be32_s(s, 72) > fl || be32_s(s, 76) * 36 > (fl - be32_s(s, 72))) ? set_err(s, 6) :
  check_sub(s, fl);

fn check_fl(s:ints, buf_len:int) -> ints =
  (be32_hi_neg(s, 108) != 0) ? set_err(s, 5) :
  (be32_s(s, 108) < 128 || be32_s(s, 108) > buf_len) ? set_err(s, 5) :
  check_space(s, be32_s(s, 108));

fn parse_som(s:ints, buf_len:int) -> ints =
  (buf_len < 128) ? set_err(s, 1) :
  (sys_ok(be16(s, 0)) == 0) ? set_err(s, 2) :
  (mag_ok(be16(s, 2)) == 0) ? set_err(s, 3) :
  (ver_ok(s) == 0) ? set_err(s, 4) :
  check_fl(s, buf_len);

fn put4(s:ints, i:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, i, v0), i + 1, v1), i + 2, v2), i + 3, v3);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);

fn tpl_raw(s:ints) -> ints =
  put4(
    put4(
      put4(
        put4(
          iterate(clr_step, 128, s),
          0, 2, 16, 1, 7),
        4, 5, 18, 64, 0),
      72, 0, 0, 0, 128),
    76, 0, 0, 0, 1);

fn tpl_raw2(s:ints) -> ints =
  put4(put4(put4(tpl_raw(s), 80, 0, 0, 0, 164), 84, 0, 0, 0, 1), 108, 0, 0, 1, 0);

fn tpl(s:ints) -> ints = stamp_xsum(tpl_raw2(s));

fn rec(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

// --- 16 valid cases (0..15) ---
fn t00(s:ints) -> ints = rec(parse_som(tpl(s), 256), 0, 1, 0);
fn t01(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 1, 11)), 256), 1, 1, 0);   // 0x020B PA-RISC 1.0
fn t02(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 1, 20)), 256), 2, 1, 0);   // 0x0214 PA-RISC 2.0
fn t03(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 6)), 256), 3, 1, 0);    // 0x0106 reloc
fn t04(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 8)), 256), 4, 1, 0);    // 0x0108 share
fn t05(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 11)), 256), 5, 1, 0);   // 0x010B demand
fn t06(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 13)), 256), 6, 1, 0);   // 0x010D dyncalib
fn t07(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 14)), 256), 7, 1, 0);   // 0x010E shlib
fn t08(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 4, 5, 49, 19, 204)), 256), 8, 1, 0);
fn t09(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(put4(put4(put4(tpl_raw2(s), 76, 0, 0, 0, 0), 80, 0, 0, 0, 128), 84, 0, 0, 0, 0), 108, 0, 0, 0, 128)), 128), 9, 1, 0);
fn t10(s:ints) -> ints = rec(parse_som(tpl(s), 512), 10, 1, 0);
fn t11(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 76, 0, 0, 0, 0)), 256), 11, 1, 0);
fn t12(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 84, 0, 0, 0, 0)), 256), 12, 1, 0);
fn t13(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(put4(tpl_raw2(s), 76, 0, 0, 0, 2), 80, 0, 0, 0, 200)), 256), 13, 1, 0);
fn t14(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 80, 0, 0, 0, 216)), 256), 14, 1, 0);
fn t15(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(put4(tpl_raw2(s), 84, 0, 0, 0, 2), 108, 0, 0, 1, 0)), 256), 15, 1, 0);

// --- 14 header error cases (16..29) ---
fn t16(s:ints) -> ints = rec(parse_som(tpl(s), 0), 16, 0, 1);
fn t17(s:ints) -> ints = rec(parse_som(tpl(s), 64), 17, 0, 1);
fn t18(s:ints) -> ints = rec(parse_som(tpl(s), 127), 18, 0, 1);
fn t19(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 1, 12)), 256), 19, 0, 2);
fn t20(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 0, 0)), 256), 20, 0, 2);
fn t21(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 1, 15)), 256), 21, 0, 2);
fn t22(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 5)), 256), 22, 0, 3);
fn t23(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 9)), 256), 23, 0, 3);
fn t24(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 12)), 256), 24, 0, 3);
fn t25(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 3, 15)), 256), 25, 0, 3);
fn t26(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 7, 1)), 256), 26, 0, 4);
fn t27(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 4, 128)), 256), 27, 0, 4);
fn t28(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 4, 0, 0, 0, 0)), 256), 28, 0, 4);
fn t29(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 108, 128)), 256), 29, 0, 5);

// --- 14 bounds / table / checksum error cases (30..43) ---
fn t30(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 108, 0, 0, 0, 127)), 256), 30, 0, 5);
fn t31(s:ints) -> ints = rec(parse_som(tpl(s), 255), 31, 0, 5);
fn t32(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 72, 128)), 256), 32, 0, 6);
fn t33(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 76, 128)), 256), 33, 0, 6);
fn t34(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 76, 0, 0, 4, 0)), 256), 34, 0, 6);
fn t35(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 76, 0, 0, 0, 4)), 256), 35, 0, 6);
fn t36(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 72, 0, 0, 1, 1)), 256), 36, 0, 6);
fn t37(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 80, 128)), 256), 37, 0, 7);
fn t38(s:ints) -> ints = rec(parse_som(stamp_xsum(w(tpl_raw2(s), 84, 128)), 256), 38, 0, 7);
fn t39(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 84, 0, 0, 4, 0)), 256), 39, 0, 7);
fn t40(s:ints) -> ints = rec(parse_som(stamp_xsum(put4(tpl_raw2(s), 84, 0, 0, 0, 3)), 256), 40, 0, 7);
fn t41(s:ints) -> ints = rec(parse_som(w(tpl(s), 124, r(tpl(s), 124) ^ 1), 256), 41, 0, 8);
fn t42(s:ints) -> ints = rec(parse_som(w(tpl(s), 127, r(tpl(s), 127) ^ 1), 256), 42, 0, 8);
fn t43(s:ints) -> ints = rec(parse_som(w(tpl(s), 12, 99), 256), 43, 0, 8);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1397706033);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
