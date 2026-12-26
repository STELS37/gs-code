// Fujitsu FM Towns PharLap .EXP ("MP" / "P3") 32-bit DOS extender
// executable header validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0  = OK
//   1  = truncated header (buf_len < 32)
//   2  = invalid magic (not LE16 0x504D "MP" or 0x3350 "P3")
//   3  = invalid last_page_bytes (> 511)
//   4  = zero num_pages (== 0)
//   5  = header_paras < 2 (< 32 bytes)
//   6  = max_extra_paras < min_extra_paras
//   7  = init_eip bit-31 overflow (>= 0x80000000)
//   8  = init_esp bit-31 overflow (>= 0x80000000)
//   9  = header size (header_paras * 16) exceeds buf_len or computed file size
//   10 = computed file size exceeds buf_len

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le16(s:ints, i:int) -> int = r(s, i) + r(s, i + 1) * 256;
fn le32_hi_neg(s:ints, i:int) -> int = ((r(s, i + 3) & 128) != 0) ? 1 : 0;

fn set_err(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);
fn set_ok(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);

fn check_size(s:ints, buf_len:int, hdr_bytes:int, fsz:int) -> ints =
  (hdr_bytes > buf_len || hdr_bytes > fsz) ? set_err(s, 9) :
  (fsz > buf_len) ? set_err(s, 10) : set_ok(s);

fn check_fields(s:ints, buf_len:int, lpb:int, np:int, hp:int, minp:int, maxp:int) -> ints =
  (lpb > 511) ? set_err(s, 3) :
  (np == 0) ? set_err(s, 4) :
  (hp < 2) ? set_err(s, 5) :
  (maxp < minp) ? set_err(s, 6) :
  (le32_hi_neg(s, 14) != 0) ? set_err(s, 7) :
  (le32_hi_neg(s, 18) != 0) ? set_err(s, 8) :
  check_size(s, buf_len, hp * 16, (lpb == 0) ? (np * 512) : ((np - 1) * 512 + lpb));

fn parse_exp(s:ints, buf_len:int) -> ints =
  (buf_len < 32) ? set_err(s, 1) :
  (le16(s, 0) != 20557 && le16(s, 0) != 13136) ? set_err(s, 2) :
  check_fields(s, buf_len, le16(s, 2), le16(s, 4), le16(s, 8), le16(s, 10), le16(s, 12));

fn put4(s:ints, i:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, i, v0), i + 1, v1), i + 2, v2), i + 3, v3);

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);

// Canonical valid 512-byte PharLap "MP" header:
//   0..1:   "MP" (0x4D, 0x50 -> LE16 0x504D = 20557)
//   2..3:   last_page_bytes = 0 (exact 1 page = 512 bytes)
//   4..5:   num_pages = 1
//   6..7:   num_relocs = 0
//   8..9:   header_paras = 2 (32 bytes)
//   10..11: min_extra_paras = 1
//   12..13: max_extra_paras = 4
//   14..17: init_eip = 0x00001000 (0x00, 0x10, 0x00, 0x00)
//   18..21: init_esp = 0x00010000 (0x00, 0x00, 0x01, 0x00)
//   22..31: zeroed
fn tpl(s:ints) -> ints =
  put4(
    put4(
      put4(
        put4(
          iterate(clr_step, 32, s),
          0, 77, 80, 0, 0),
        4, 1, 0, 0, 0),
      8, 2, 0, 1, 0),
    12, 4, 0, 0, 16);

fn tpl_full(s:ints) -> ints = w(tpl(s), 20, 1);

fn tpl_p3(s:ints) -> ints = w(w(tpl_full(s), 0, 80), 1, 51);

fn rec(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

// --- 16 valid cases (0..15) ---
fn t00(s:ints) -> ints = rec(parse_exp(tpl_full(s), 512), 0, 1, 0);
fn t01(s:ints) -> ints = rec(parse_exp(tpl_p3(s), 512), 1, 1, 0);
fn t02(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 2, 1), 32), 2, 1, 0); // fsz=1? wait hdr=32 > 1 -> bad! use lpb=32
fn t02_ok(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 2, 32), 32), 2, 1, 0);
fn t03(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 255), 3, 1), 511), 3, 1, 0);
fn t04(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 4, 2), 1024), 4, 1, 0);
fn t05(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 10), 4, 2), 522), 5, 1, 0);
fn t06(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 8, 4), 512), 6, 1, 0);
fn t07(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 8, 32), 512), 7, 1, 0);
fn t08(s:ints) -> ints = rec(parse_exp(put4(tpl_full(s), 10, 0, 0, 0, 0), 512), 8, 1, 0);
fn t09(s:ints) -> ints = rec(parse_exp(put4(tpl_full(s), 10, 20, 0, 20, 0), 512), 9, 1, 0);
fn t10(s:ints) -> ints = rec(parse_exp(put4(tpl_full(s), 14, 0, 0, 0, 0), 512), 10, 1, 0);
fn t11(s:ints) -> ints = rec(parse_exp(put4(tpl_full(s), 18, 255, 255, 255, 127), 512), 11, 1, 0);
fn t12(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 6, 5), 512), 12, 1, 0);
fn t13(s:ints) -> ints = rec(parse_exp(tpl_full(s), 1000), 13, 1, 0);
fn t14(s:ints) -> ints = rec(parse_exp(w(w(tpl_p3(s), 4, 4), 8, 8), 2048), 14, 1, 0);
fn t15(s:ints) -> ints = rec(parse_exp(w(tpl_p3(s), 2, 128), 256), 15, 1, 0);

// --- 14 header error cases (16..29) ---
fn t16(s:ints) -> ints = rec(parse_exp(tpl_full(s), 0), 16, 0, 1);
fn t17(s:ints) -> ints = rec(parse_exp(tpl_full(s), 16), 17, 0, 1);
fn t18(s:ints) -> ints = rec(parse_exp(tpl_full(s), 31), 18, 0, 1);
fn t19(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 0, 77), 1, 90), 512), 19, 0, 2); // MZ
fn t20(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 0, 0), 1, 0), 512), 20, 0, 2);
fn t21(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 0, 80), 1, 52), 512), 21, 0, 2); // P4
fn t22(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 0, 77), 1, 81), 512), 22, 0, 2); // MQ
fn t23(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 0), 3, 2), 512), 23, 0, 3);   // 512
fn t24(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 255), 3, 255), 512), 24, 0, 3); // 65535
fn t25(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 4, 0), 512), 25, 0, 4);
fn t26(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 8, 0), 512), 26, 0, 5);
fn t27(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 8, 1), 512), 27, 0, 5);
fn t28(s:ints) -> ints = rec(parse_exp(put4(tpl_full(s), 10, 5, 0, 4, 0), 512), 28, 0, 6);
fn t29(s:ints) -> ints = rec(parse_exp(put4(tpl_full(s), 10, 0, 1, 255, 0), 512), 29, 0, 6);

// --- 14 bounds/overflow error cases (30..43) ---
fn t30(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 17, 128), 512), 30, 0, 7);
fn t31(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 17, 255), 512), 31, 0, 7);
fn t32(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 21, 128), 512), 32, 0, 8);
fn t33(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 21, 255), 512), 33, 0, 8);
fn t34(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 8, 33), 512), 34, 0, 9);   // hdr=528 > buf=512
fn t35(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 8, 64), 512), 35, 0, 9);   // hdr=1024 > buf=512
fn t36(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 64), 8, 5), 512), 36, 0, 9); // hdr=80 > fsz=64
fn t37(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 16), 8, 2), 512), 37, 0, 9); // hdr=32 > fsz=16
fn t38(s:ints) -> ints = rec(parse_exp(tpl_full(s), 511), 38, 0, 10);            // fsz=512 > 511
fn t39(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 4, 2), 1023), 39, 0, 10);  // fsz=1024 > 1023
fn t40(s:ints) -> ints = rec(parse_exp(w(tpl_full(s), 4, 3), 1024), 40, 0, 10);  // fsz=1536 > 1024
fn t41(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 2, 255), 3, 1), 510), 41, 0, 10); // fsz=511 > 510
fn t42(s:ints) -> ints = rec(parse_exp(w(w(tpl_full(s), 4, 255), 5, 255), 65536), 42, 0, 10); // max LE16 pages
fn t43(s:ints) -> ints = rec(parse_exp(w(w(tpl_p3(s), 2, 1), 4, 2), 512), 43, 0, 10); // fsz=513 > 512

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02_ok(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1345537368);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
