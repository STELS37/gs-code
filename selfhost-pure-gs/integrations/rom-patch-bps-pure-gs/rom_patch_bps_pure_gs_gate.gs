// BPS binary patch ("BPS1") header, bijective VLQ action stream &
// 12-byte CRC32 footer validator (Pure-GS zero-libc S1)
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = invalid total length (< 19 or > 256)
//   2 = invalid magic (not "BPS1" = 0x42 0x50 0x53 0x31)
//   3 = truncated or overflow header VLQ (source/target/metadata size)
//   4 = metadata_size > 64 or extends past action_end
//   5 = source_size or target_size exceeds 65536
//   6 = truncated/overflow action VLQ or TargetRead literal overflow
//   7 = SourceRead / SourceCopy out of bounds on source
//   8 = TargetCopy offset out of bounds on current output buffer
//   9 = final output offset != target_size or action exceeds target_size

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b(s:ints, i:int) -> int = r(s, i);
fn put4(s:ints, i:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, i, v0), i + 1, v1), i + 2, v2), i + 3, v3);

fn put_crc(s:ints, off:int) -> ints =
  put4(put4(put4(s, off, 17, 34, 51, 68), off + 4, 85, 102, 119, 136), off + 8, 153, 170, 187, 204);

fn set_err(s:ints, rc:int) -> ints = w(w(w(s, 1024, 0), 1025, rc), 1026, 1);
fn set_ok(s:ints) -> ints = w(w(w(s, 1024, 1), 1025, 0), 1026, 1);

// Pure scalar bijective base-128 VLQ reader (never mutates s).
// Returns byte length 1..4, or 0 if truncated/overflow.
fn vlq_len(s:ints, pos:int, endp:int) -> int =
  (pos >= endp) ? 0 :
  ((b(s, pos) & 128) != 0) ? 1 :
  ((pos + 1) >= endp) ? 0 :
  ((b(s, pos + 1) & 128) != 0) ? 2 :
  ((pos + 2) >= endp) ? 0 :
  ((b(s, pos + 2) & 128) != 0) ? 3 :
  ((pos + 3) >= endp) ? 0 :
  ((b(s, pos + 3) & 128) != 0) ? 4 : 0;

fn vlq_v2(x0:int, x1:int) -> int = x0 + 128 + x1 * 128;
fn vlq_v3(x0:int, x1:int, x2:int) -> int = x0 + 128 + (x1 + 128) * 128 + x2 * 16384;
fn vlq_v4(x0:int, x1:int, x2:int, x3:int) -> int =
  x0 + 128 + (x1 + 128) * 128 + (x2 + 128) * 16384 + x3 * 2097152;

fn vlq_val(s:ints, pos:int, l:int) -> int =
  (l == 1) ? (b(s, pos) & 127) :
  (l == 2) ? vlq_v2(b(s, pos) & 127, b(s, pos + 1) & 127) :
  (l == 3) ? vlq_v3(b(s, pos) & 127, b(s, pos + 1) & 127, b(s, pos + 2) & 127) :
  vlq_v4(b(s, pos) & 127, b(s, pos + 1) & 127, b(s, pos + 2) & 127, b(s, pos + 3) & 127);

// Action loop state:
//   1024 = ok (1/0), 1025 = rc, 1026 = done (1/0)
//   1027 = pos, 1028 = aend, 1029 = source_size, 1030 = target_size
//   1031 = out_off, 1032 = src_rel, 1033 = tgt_rel, 1034 = act_cnt

fn act_sr(s:ints, nextp:int, ss:int, ts:int, oo:int, alen:int, ac:int) -> ints =
  ((oo + alen) > ss || (oo + alen) > ts) ? set_err(s, 7) :
  w(w(w(s, 1027, nextp), 1031, oo + alen), 1034, ac + 1);

fn act_tr(s:ints, nextp:int, aend:int, ts:int, oo:int, alen:int, ac:int) -> ints =
  ((nextp + alen) > aend) ? set_err(s, 6) :
  ((oo + alen) > ts) ? set_err(s, 9) :
  w(w(w(s, 1027, nextp + alen), 1031, oo + alen), 1034, ac + 1);

fn act_sc_go(s:ints, nextp:int, ol:int, ss:int, ts:int, oo:int, alen:int, ac:int, nsr:int) -> ints =
  (nsr < 0 || (nsr + alen) > ss) ? set_err(s, 7) :
  ((oo + alen) > ts) ? set_err(s, 9) :
  w(w(w(w(s, 1027, nextp + ol), 1031, oo + alen), 1032, nsr + alen), 1034, ac + 1);

fn act_sc(s:ints, nextp:int, aend:int, ss:int, ts:int, oo:int, sr:int, alen:int, ac:int, ol:int) -> ints =
  (ol == 0) ? set_err(s, 6) :
  act_sc_go(s, nextp, ol, ss, ts, oo, alen, ac,
    ((vlq_val(s, nextp, ol) & 1) != 0) ? (sr - (vlq_val(s, nextp, ol) / 2)) : (sr + (vlq_val(s, nextp, ol) / 2)));

fn act_tc_go(s:ints, nextp:int, ol:int, ts:int, oo:int, alen:int, ac:int, ntr:int) -> ints =
  (ntr < 0 || ntr >= oo) ? set_err(s, 8) :
  ((oo + alen) > ts) ? set_err(s, 9) :
  w(w(w(w(s, 1027, nextp + ol), 1031, oo + alen), 1033, ntr + alen), 1034, ac + 1);

fn act_tc(s:ints, nextp:int, aend:int, ts:int, oo:int, tr:int, alen:int, ac:int, ol:int) -> ints =
  (ol == 0) ? set_err(s, 6) :
  act_tc_go(s, nextp, ol, ts, oo, alen, ac,
    ((vlq_val(s, nextp, ol) & 1) != 0) ? (tr - (vlq_val(s, nextp, ol) / 2)) : (tr + (vlq_val(s, nextp, ol) / 2)));

fn act_dispatch(s:ints, pos:int, aend:int, l:int, dv:int) -> ints =
  ((dv & 3) == 0) ? act_sr(s, pos + l, r(s, 1029), r(s, 1030), r(s, 1031), (dv / 4) + 1, r(s, 1034)) :
  ((dv & 3) == 1) ? act_tr(s, pos + l, aend, r(s, 1030), r(s, 1031), (dv / 4) + 1, r(s, 1034)) :
  ((dv & 3) == 2) ? act_sc(s, pos + l, aend, r(s, 1029), r(s, 1030), r(s, 1031), r(s, 1032), (dv / 4) + 1, r(s, 1034), vlq_len(s, pos + l, aend)) :
  act_tc(s, pos + l, aend, r(s, 1030), r(s, 1031), r(s, 1033), (dv / 4) + 1, r(s, 1034), vlq_len(s, pos + l, aend));

fn act_hdr(s:ints, pos:int, aend:int, l:int) -> ints =
  (l == 0) ? set_err(s, 6) : act_dispatch(s, pos, aend, l, vlq_val(s, pos, l));

fn act_step(s:ints, i:int) -> ints =
  (r(s, 1026) != 0) ? s :
  (r(s, 1027) == r(s, 1028)) ? ((r(s, 1031) == r(s, 1030)) ? set_ok(s) : set_err(s, 9)) :
  (r(s, 1027) > r(s, 1028)) ? set_err(s, 6) :
  act_hdr(s, r(s, 1027), r(s, 1028), vlq_len(s, r(s, 1027), r(s, 1028)));

fn run_actions(s:ints, startp:int, aend:int, ss:int, ts:int) -> ints =
  iterate(act_step, 64,
    w(w(w(w(w(w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, startp), 1028, aend), 1029, ss), 1030, ts), 1031, 0), 1032, 0), 1033, 0), 1034, 0));

fn parse_ms(s:ints, p2:int, aend:int, ss:int, ts:int, l2:int) -> ints =
  (l2 == 0) ? set_err(s, 3) :
  (vlq_val(s, p2, l2) > 64 || (p2 + l2 + vlq_val(s, p2, l2)) > aend) ? set_err(s, 4) :
  (ss > 65536 || ts > 65536) ? set_err(s, 5) :
  run_actions(s, p2 + l2 + vlq_val(s, p2, l2), aend, ss, ts);

fn parse_ts(s:ints, p1:int, aend:int, ss:int, l1:int) -> ints =
  (l1 == 0) ? set_err(s, 3) :
  parse_ms(s, p1 + l1, aend, ss, vlq_val(s, p1, l1), vlq_len(s, p1 + l1, aend));

fn parse_ss(s:ints, aend:int, l0:int) -> ints =
  (l0 == 0) ? set_err(s, 3) :
  parse_ts(s, 4 + l0, aend, vlq_val(s, 4, l0), vlq_len(s, 4 + l0, aend));

fn finish_parse(s:ints) -> ints =
  (r(s, 1026) == 0) ? set_err(s, 6) : s;

fn parse_bps(s:ints, buf_len:int) -> ints =
  (buf_len < 19 || buf_len > 256) ? set_err(s, 1) :
  (b(s, 0) != 66 || b(s, 1) != 80 || b(s, 2) != 83 || b(s, 3) != 49) ? set_err(s, 2) :
  finish_parse(parse_ss(s, buf_len - 12, vlq_len(s, 4, buf_len - 12)));

// Record test result at slot 7944 + idx (1 = pass, 0 = fail)
fn rec(s:ints, idx:int, expect_ok:int, expect_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == expect_ok && r(s, 1025) == expect_rc) ? 1 : 0);

// Canonical 29-byte valid BPS1 template (aend = 17):
//   0..3:   "BPS1" (66, 80, 83, 49)
//   4:      source_size = 10   (138)
//   5:      target_size = 10   (138)
//   6:      metadata_size = 2  (130)
//   7..8:   "hi"               (104, 105)
//   9:      SourceRead(2)      (132)
//   10..12: TargetRead(2) "AB" (133, 65, 66)
//   13..14: SourceCopy(3, +2)  (138, 132)
//   15..16: TargetCopy(3, +1)  (139, 130)
//   17..28: 12-byte CRC32 footer
fn tpl(s:ints) -> ints =
  put_crc(
    put4(
      put4(
        put4(
          put4(w(s, 16, 130), 0, 66, 80, 83, 49),
          4, 138, 138, 130, 104),
        8, 105, 132, 133, 65),
      12, 66, 138, 132, 139),
    17);

// --- 16 valid cases (0..15) ---
fn t00(s:ints) -> ints = rec(parse_bps(tpl(s), 29), 0, 1, 0);
fn t01(s:ints) -> ints = rec(parse_bps(put_crc(put4(put4(put4(tpl(s), 6, 128, 132, 133, 65), 10, 66, 138, 132, 139), 14, 130, 0, 0, 0), 15), 27), 1, 1, 0);
fn t02(s:ints) -> ints = rec(parse_bps(put_crc(put4(tpl(s), 4, 128, 128, 128, 0), 7), 19), 2, 1, 0);
fn t03(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 128), 7, 164), 8), 20), 3, 1, 0);
fn t04(s:ints) -> ints = rec(parse_bps(put_crc(put4(w(tpl(s), 8, 90), 4, 128, 129, 128, 129), 9), 21), 4, 1, 0);
fn t05(s:ints) -> ints = rec(parse_bps(put_crc(put4(put4(w(tpl(s), 6, 128), 7, 141, 1, 2, 3), 11, 4, 148, 0, 0), 13), 25), 5, 1, 0);
fn t06(s:ints) -> ints = rec(parse_bps(put_crc(put4(tpl(s), 6, 128, 166, 128, 0), 9), 21), 6, 1, 0);
fn t07(s:ints) -> ints = rec(parse_bps(put_crc(put4(put4(w(tpl(s), 6, 128), 7, 142, 140, 142, 141), 11, 134, 128, 0, 0), 13), 25), 7, 1, 0);
fn t08(s:ints) -> ints = rec(parse_bps(put_crc(put4(w(tpl(s), 6, 128), 7, 129, 77, 163, 128), 11), 23), 8, 1, 0);
fn t09(s:ints) -> ints = rec(parse_bps(put_crc(put4(put4(w(tpl(s), 6, 128), 7, 137, 1, 2, 3), 11, 135, 130, 147, 133), 15), 27), 9, 1, 0);
fn t10(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 138), 17, 164), 18), 30), 10, 1, 0);
fn t11(s:ints) -> ints = rec(parse_bps(put_crc(put4(tpl(s), 4, 148, 133, 128, 144), 8), 20), 11, 1, 0);
fn t12(s:ints) -> ints = rec(parse_bps(put_crc(put4(put4(tpl(s), 4, 130, 136, 128, 132), 8, 151, 128, 0, 0), 10), 22), 12, 1, 0);
fn t13(s:ints) -> ints = rec(parse_bps(put_crc(put4(tpl(s), 6, 128, 144, 146, 138), 10), 22), 13, 1, 0);
fn t14(s:ints) -> ints = rec(parse_bps(put_crc(put4(put4(tpl(s), 4, 0, 128, 0, 128), 8, 128, 124, 130, 0), 11), 23), 14, 1, 0);
fn t15(s:ints) -> ints = rec(parse_bps(w(w(w(tpl(s), 26, 255), 27, 255), 28, 255), 29), 15, 1, 0);

// --- 14 header/metadata error cases (16..29) ---
fn t16(s:ints) -> ints = rec(parse_bps(tpl(s), 0), 16, 0, 1);
fn t17(s:ints) -> ints = rec(parse_bps(tpl(s), 18), 17, 0, 1);
fn t18(s:ints) -> ints = rec(parse_bps(tpl(s), 257), 18, 0, 1);
fn t19(s:ints) -> ints = rec(parse_bps(w(tpl(s), 0, 65), 29), 19, 0, 2);
fn t20(s:ints) -> ints = rec(parse_bps(w(tpl(s), 1, 81), 29), 20, 0, 2);
fn t21(s:ints) -> ints = rec(parse_bps(w(tpl(s), 2, 84), 29), 21, 0, 2);
fn t22(s:ints) -> ints = rec(parse_bps(w(tpl(s), 3, 50), 29), 22, 0, 2);
fn t23(s:ints) -> ints = rec(parse_bps(w(w(tpl(s), 4, 0), 5, 0), 19), 23, 0, 3);
fn t24(s:ints) -> ints = rec(parse_bps(put4(w(tpl(s), 8, 128), 4, 0, 0, 0, 0), 29), 24, 0, 3);
fn t25(s:ints) -> ints = rec(parse_bps(w(w(tpl(s), 5, 0), 6, 0), 19), 25, 0, 3);
fn t26(s:ints) -> ints = rec(parse_bps(w(tpl(s), 6, 0), 19), 26, 0, 3);
fn t27(s:ints) -> ints = rec(parse_bps(w(tpl(s), 6, 193), 29), 27, 0, 4);
fn t28(s:ints) -> ints = rec(parse_bps(w(tpl(s), 6, 148), 29), 28, 0, 4);
fn t29(s:ints) -> ints = rec(parse_bps(put4(w(tpl(s), 8, 128), 4, 0, 0, 132, 128), 29), 29, 0, 5);

// --- 14 action-stream/footer cases (30..43), incl. t37 2-byte VLQ source_size=128 valid regression ---
fn t30(s:ints) -> ints = rec(parse_bps(put4(w(tpl(s), 8, 128), 4, 128, 0, 0, 132), 29), 30, 0, 5);
fn t31(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 128), 7, 0), 8), 20), 31, 0, 6);
fn t32(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 128), 7, 137), 9), 21), 32, 0, 6);
fn t33(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 128), 7, 134), 8), 20), 33, 0, 6);
fn t34(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 128), 7, 135), 8), 20), 34, 0, 6);
fn t35(s:ints) -> ints = rec(parse_bps(put_crc(w(w(w(tpl(s), 4, 129), 6, 128), 7, 132), 8), 20), 35, 0, 7);
fn t36(s:ints) -> ints = rec(parse_bps(put_crc(w(w(w(tpl(s), 6, 128), 7, 134), 8, 131), 9), 21), 36, 0, 7);
fn t37(s:ints) -> ints =
  rec(parse_bps(
    put_crc(
      put4(
        put4(
          put4(w(w(tpl(s), 16, 139), 17, 130), 4, 0, 128, 138, 130),
          8, 104, 105, 132, 133),
        12, 65, 66, 138, 132),
      18),
    30), 37, 1, 0);
fn t38(s:ints) -> ints = rec(parse_bps(put_crc(w(w(w(tpl(s), 6, 128), 7, 138), 8, 146), 9), 21), 38, 0, 7);
fn t39(s:ints) -> ints = rec(parse_bps(put_crc(w(w(w(tpl(s), 6, 128), 7, 135), 8, 128), 9), 21), 39, 0, 8);
fn t40(s:ints) -> ints = rec(parse_bps(put_crc(put4(w(tpl(s), 6, 128), 7, 129, 65, 135, 131), 11), 23), 40, 0, 8);
fn t41(s:ints) -> ints = rec(parse_bps(put_crc(put4(w(tpl(s), 6, 128), 7, 129, 65, 135, 130), 11), 23), 41, 0, 8);
fn t42(s:ints) -> ints = rec(parse_bps(put_crc(w(w(tpl(s), 6, 128), 7, 132), 8), 20), 42, 0, 9);
fn t43(s:ints) -> ints = rec(parse_bps(put_crc(put4(w(tpl(s), 5, 129), 6, 128, 133, 65, 66), 10), 22), 43, 0, 9);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1112560433);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
