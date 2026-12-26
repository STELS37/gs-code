// Cisco Discovery Protocol (CDP v1/v2) frame header, RFC 1071 16-bit
// ones-complement checksum & TLV stream validator (Pure-GS zero-libc S1).
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = truncated frame (buf_len < 4)
//   2 = invalid CDP version (not 1 or 2)
//   3 = invalid RFC 1071 16-bit ones-complement checksum (!= 0xFFFF)
//   4 = invalid TLV type (not in 0x0001..0x001F or 0x1000..0x1003)
//   5 = invalid TLV length (< 4) or out-of-bounds (off + len > buf_len)
//   6 = non-printable ASCII byte in Device ID TLV (0x0001)
//   7 = trailing unconsumed bytes (partial TLV header)
//
// Scratch slots:
//   0..255     : active packet buffer
//   512        : buf_len
//   513        : walk_off
//   514        : walk_tlv_type
//   515        : walk_tlv_len
//   516        : walk_tlv_cnt
//   517        : walk_err
//   518        : walk_csum (RFC 1071 running sum)
//   519        : walk_has_devid
//   521        : csum_fold_tmp
//   1024..1025 : parse result (ok, rc)
//   7936..7943 : summary (ok, total, pass, fail, grpA, grpB, grpC, magic 0x43445031)
//   7944..7987 : per-test pass flags (44 vectors)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);
fn set_ok(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);

fn fold_step(s:ints, i:int) -> ints =
  w(s, 521, (r(s, 521) & 65535) + (r(s, 521) / 65536));

fn fold_csum(s:ints) -> ints =
  iterate(fold_step, 3, w(s, 521, r(s, 518)));

fn csum_add_byte(s:ints, i:int) -> ints =
  w(s, 518, r(s, 518) + (((i & 1) == 0) ? ((r(s, i) & 255) * 256) : (r(s, i) & 255)));

fn csum_fill_step(s:ints, i:int) -> ints =
  (i >= r(s, 512)) ? s : csum_add_byte(s, i);

fn stamp_csum_bytes(s:ints) -> ints =
  w(w(s, 2, ((65535 - (r(s, 521) & 65535)) / 256) & 255),
    3, (65535 - (r(s, 521) & 65535)) & 255);

fn apply_csum(s:ints) -> ints =
  stamp_csum_bytes(fold_csum(iterate(csum_fill_step, 256, w(w(w(s, 2, 0), 3, 0), 518, 0))));

fn type_ok(t:int) -> int =
  ((t >= 1 && t <= 31) || (t >= 4096 && t <= 4099)) ? 1 : 0;

fn walk_rel3_ok(s:ints, off:int, ttype:int, tlen:int) -> ints =
  w(w(w(w(s, 515, tlen),
        516, r(s, 516) + 1),
      519, (ttype == 1) ? 1 : r(s, 519)),
    513, (tlen == 4) ? (off + 4) : off);

fn walk_rel3(s:ints, i:int, b:int, off:int) -> ints =
  (type_ok(r(s, 514)) == 0) ? w(s, 517, 4) :
  ((r(s, 515) + b < 4 || off + r(s, 515) + b > r(s, 512)) ? w(s, 517, 5) :
   walk_rel3_ok(s, off, r(s, 514), r(s, 515) + b));

fn walk_payload(s:ints, i:int, b:int, off:int) -> ints =
  (r(s, 514) == 1 && (b < 32 || b > 126)) ? w(s, 517, 6) :
  ((i == off + r(s, 515) - 1) ? w(s, 513, off + r(s, 515)) : s);

fn walk_tlv_byte(s:ints, i:int, b:int, off:int, rel:int) -> ints =
  (rel == 0) ? w(w(s, 514, b * 256), 515, 0) :
  (rel == 1) ? w(s, 514, r(s, 514) + b) :
  (rel == 2) ? w(s, 515, b * 256) :
  (rel == 3) ? walk_rel3(s, i, b, off) :
  walk_payload(s, i, b, off);

fn walk_after_csum(s:ints, i:int) -> ints =
  (i < 4 || r(s, 517) != 0) ? s :
  walk_tlv_byte(s, i, r(s, i) & 255, r(s, 513), i - r(s, 513));

fn walk_step(s:ints, i:int) -> ints =
  (i >= r(s, 512)) ? s : walk_after_csum(csum_add_byte(s, i), i);

fn walk_init(s:ints, blen:int) -> ints =
  w(w(w(w(w(w(w(w(s, 512, blen), 513, 4), 514, 0), 515, 0), 516, 0), 517, 0), 518, 0), 519, 0);

fn finalize_parse(s:ints, blen:int) -> ints =
  ((r(s, 521) & 65535) != 65535) ? set_err(s, 3) :
  (r(s, 517) != 0) ? set_err(s, r(s, 517)) :
  (r(s, 513) != blen) ? set_err(s, 7) :
  set_ok(s);

fn parse_cdp(s:ints, blen:int) -> ints =
  (blen < 4) ? set_err(s, 1) :
  (((r(s, 0) & 255) != 1 && (r(s, 0) & 255) != 2) ? set_err(s, 2) :
   finalize_parse(fold_csum(iterate(walk_step, 256, walk_init(s, blen))), blen));

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 64, s);

fn put_hdr(s:ints, ver:int, ttl:int, blen:int) -> ints =
  w(w(w(w(w(clr(s), 0, ver), 1, ttl), 2, 0), 3, 0), 512, blen);

fn put_tlv(s:ints, off:int, ttype:int, tlen:int) -> ints =
  w(w(w(w(s, off, (ttype / 256) & 255), off + 1, ttype & 255),
      off + 2, (tlen / 256) & 255), off + 3, tlen & 255);

fn put2(s:ints, off:int, b0:int, b1:int) -> ints =
  w(w(s, off, b0), off + 1, b1);

fn put3(s:ints, off:int, b0:int, b1:int, b2:int) -> ints =
  w(w(w(s, off, b0), off + 1, b1), off + 2, b2);

fn put4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn put6(s:ints, off:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int) -> ints =
  w(w(put4(s, off, b0, b1, b2, b3), off + 4, b4), off + 5, b5);

fn rec(s:ints, idx:int, exp_ok:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok) ? 1 : 0);

fn rec_rc(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

fn ok_case(s:ints, idx:int, blen:int) -> ints =
  rec_rc(parse_cdp(apply_csum(s), blen), idx, 1, 0);

fn err_case(s:ints, idx:int, blen:int, exp_rc:int) -> ints =
  rec_rc(parse_cdp(apply_csum(s), blen), idx, 0, exp_rc);

fn err_raw(s:ints, idx:int, blen:int, exp_rc:int) -> ints =
  rec_rc(parse_cdp(s, blen), idx, 0, exp_rc);

// --- Group A: 16 vectors (header & RFC 1071 checksum) ---
fn t00(s:ints) -> ints = ok_case(put_hdr(s, 2, 180, 4), 0, 4);
fn t01(s:ints) -> ints = ok_case(put_hdr(s, 1, 60, 4), 1, 4);
fn t02(s:ints) -> ints = ok_case(put2(put_tlv(put_hdr(s, 2, 180, 10), 4, 1, 6), 8, 82, 49), 2, 10);
fn t03(s:ints) -> ints = ok_case(put3(put_tlv(put_hdr(s, 2, 180, 11), 4, 1, 7), 8, 83, 87, 49), 3, 11);
fn t04(s:ints) -> ints = ok_case(put4(put_tlv(put_hdr(s, 1, 120, 12), 4, 1, 8), 8, 99, 111, 114, 101), 4, 12);
fn t05(s:ints) -> ints = ok_case(put_hdr(s, 2, 0, 4), 5, 4);
fn t06(s:ints) -> ints = ok_case(put_hdr(s, 2, 255, 4), 6, 4);
fn t07(s:ints) -> ints =
  ok_case(put2(put_tlv(w(put_tlv(put_hdr(s, 2, 180, 15), 4, 1, 5), 8, 65), 9, 3, 6), 13, 101, 48), 7, 15);
fn t08(s:ints) -> ints =
  ok_case(put_tlv(put4(put_tlv(w(put_tlv(put_hdr(s, 2, 180, 21), 4, 1, 5), 8, 88), 9, 4, 8), 13, 0, 0, 0, 40), 17, 5, 4), 8, 21);
fn t09(s:ints) -> ints = err_raw(clr(s), 9, 0, 1);
fn t10(s:ints) -> ints = err_raw(put_hdr(s, 2, 180, 3), 10, 3, 1);
fn t11(s:ints) -> ints = err_case(put_hdr(s, 0, 180, 4), 11, 4, 2);
fn t12(s:ints) -> ints = err_case(put_hdr(s, 3, 180, 4), 12, 4, 2);
fn t13(s:ints) -> ints = err_case(put_hdr(s, 255, 180, 4), 13, 4, 2);
fn t14(s:ints) -> ints =
  err_raw(w(apply_csum(put_hdr(s, 2, 180, 4)), 3, r(apply_csum(put_hdr(s, 2, 180, 4)), 3) ^ 1), 14, 4, 3);
fn t15(s:ints) -> ints = err_raw(put_hdr(s, 2, 180, 4), 15, 4, 3);

// --- Group B: 14 vectors (TLV framing & type bounds) ---
fn t16(s:ints) -> ints = ok_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 97), 16, 9);
fn t17(s:ints) -> ints = ok_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 31, 4), 17, 8);
fn t18(s:ints) -> ints = ok_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 4096, 4), 18, 8);
fn t19(s:ints) -> ints = ok_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 4099, 4), 19, 8);
fn t20(s:ints) -> ints = ok_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 6, 4), 20, 8);
fn t21(s:ints) -> ints =
  ok_case(put_tlv(put_tlv(put_tlv(put_tlv(put_hdr(s, 2, 180, 20), 4, 1, 4), 8, 2, 4), 12, 3, 4), 16, 4097, 4), 21, 20);
fn t22(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 0, 4), 22, 8, 4);
fn t23(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 32, 4), 23, 8, 4);
fn t24(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 4095, 4), 24, 8, 4);
fn t25(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 4100, 4), 25, 8, 4);
fn t26(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 1, 0), 26, 8, 5);
fn t27(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 1, 3), 27, 8, 5);
fn t28(s:ints) -> ints = err_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 2, 5), 28, 8, 5);
fn t29(s:ints) -> ints = err_case(put2(put_hdr(s, 2, 180, 6), 4, 0, 1), 29, 6, 7);

// --- Group C: 14 vectors (Device ID ASCII & edge cases) ---
fn t30(s:ints) -> ints = ok_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 32), 30, 9);
fn t31(s:ints) -> ints = ok_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 126), 31, 9);
fn t32(s:ints) -> ints = ok_case(put6(put_tlv(put_hdr(s, 2, 180, 14), 4, 1, 10), 8, 114, 116, 114, 45, 48, 49), 32, 14);
fn t33(s:ints) -> ints = ok_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 4098, 5), 8, 170), 33, 9);
fn t34(s:ints) -> ints = ok_case(put2(put_tlv(put_hdr(s, 1, 180, 10), 4, 2, 6), 8, 0, 255), 34, 10);
fn t35(s:ints) -> ints = ok_case(put_tlv(put_hdr(s, 2, 180, 8), 4, 1, 4), 35, 8);
fn t36(s:ints) -> ints =
  ok_case(w(put_tlv(put2(put_tlv(put2(put_tlv(put_hdr(s, 2, 180, 24), 4, 1, 6), 8, 78, 49), 10, 10, 6), 14, 0, 1), 16, 11, 8), 20, 1), 36, 24);
fn t37(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 0), 37, 9, 6);
fn t38(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 9), 38, 9, 6);
fn t39(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 10), 39, 9, 6);
fn t40(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 31), 40, 9, 6);
fn t41(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 127), 41, 9, 6);
fn t42(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 128), 42, 9, 6);
fn t43(s:ints) -> ints = err_case(w(put_tlv(put_hdr(s, 2, 180, 9), 4, 1, 5), 8, 255), 43, 9, 6);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1128550449);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
