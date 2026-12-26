// Pure-GS zero-libc RFC 4666 M3UA / SIGTRAN Guard
// Strict linear s:ints, zero recursion, zero libc, no signed i32 bit-31 shifts.
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, ok_cnt, abi_ver=1, magic=0x4d335541 "M3UA", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u16be(s:ints, pos:int) -> int = r(s, pos) * 256 + r(s, pos + 1);
fn u32hi(s:ints, pos:int) -> int = r(s, pos) * 256 + r(s, pos + 1);
fn u32lo(s:ints, pos:int) -> int = r(s, pos + 2) * 256 + r(s, pos + 3);

fn valid_class_type(c:int, t:int) -> int =
  c == 0 ? ((t >= 0 && t <= 1) ? 1 : 0) :
  (c == 1 ? (t == 1 ? 1 : 0) :
  (c == 2 ? ((t >= 1 && t <= 6) ? 1 : 0) :
  (c == 3 ? ((t >= 1 && t <= 6) ? 1 : 0) :
  (c == 4 ? ((t >= 1 && t <= 4) ? 1 : 0) :
  (c == 9 ? ((t >= 1 && t <= 4) ? 1 : 0) : 0)))));

fn is_known_tag(tag:int) -> int =
  (tag == 4 || tag == 6 || tag == 7 || tag == 9 || tag == 11 || tag == 12 || tag == 13 || tag == 17 || tag == 18 || tag == 19) ? 1 :
  ((tag == 512 || tag == 516 || tag == 517 || tag == 518 || tag == 519 || tag == 520 || tag == 521 || tag == 522 || tag == 523 || tag == 524 || tag == 525 || tag == 526 || tag == 527 || tag == 528 || tag == 530 || tag == 531) ? 1 : 0);

fn tag_dup_bit(tag:int) -> int =
  tag == 6 ? 1 : (tag == 11 ? 2 : (tag == 12 ? 4 : (tag == 13 ? 8 : (tag == 17 ? 16 : (tag == 18 ? 32 : (tag == 19 ? 64 : (tag == 512 ? 128 : (tag == 528 ? 256 : (tag == 516 ? 512 : (tag == 517 ? 1024 : (tag == 518 ? 2048 : 0)))))))))));

fn has_bit(mask:int, bit:int) -> int = (bit > 0 && ((mask / bit) % 2) == 1) ? 1 : 0;

fn check_pad_step(s:ints, i:int) -> ints =
  r(s, 1000) != 0 ? s :
  (r(s, r(s, 1008) + i) != 0 ? w(s, 1000, 7) : s);

fn check_proto_data(s:ints, ppos:int, plen:int) -> int =
  plen <= 16 ? 11 :
  ((r(s, ppos + 4) != 0 || (r(s, ppos + 5) == 0 && r(s, ppos + 6) == 0 && r(s, ppos + 7) == 0)) ? 11 :
  ((r(s, ppos + 8) != 0 || (r(s, ppos + 9) == 0 && r(s, ppos + 10) == 0 && r(s, ppos + 11) == 0)) ? 11 :
  ((r(s, ppos + 12) > 15 || r(s, ppos + 13) > 3 || r(s, ppos + 14) > 3 || r(s, ppos + 15) > 15) ? 11 : 0)));

fn check_param_val(s:ints, tag:int, ppos:int, plen:int) -> int =
  tag == 6 ? ((plen < 8 || (plen % 4) != 0) ? 10 : 0) :
  (tag == 11 ? (plen != 8 ? 10 : ((u32hi(s, ppos + 4) != 0 || u32lo(s, ppos + 4) < 1 || u32lo(s, ppos + 4) > 3) ? 10 : 0)) :
  ((tag == 12 || tag == 13 || tag == 17 || tag == 19 || tag == 512 || tag == 516 || tag == 517 || tag == 518 || tag == 522 || tag == 530 || tag == 531) ? (plen != 8 ? 10 : 0) :
  (tag == 18 ? ((plen < 8 || (plen % 4) != 0) ? 10 : 0) :
  (tag == 528 ? check_proto_data(s, ppos, plen) : 0))));

fn process_tlv_body(s:ints, off:int, mlen:int, tag:int, plen:int, pad:int, nxt:int) -> ints =
  (plen < 4 || off + plen + pad > mlen) ? w(s, 1000, 6) :
  (is_known_tag(tag) == 0 ? w(s, 1000, 8) :
  (has_bit(r(s, 1003), tag_dup_bit(tag)) == 1 ? w(s, 1000, 9) :
  (check_param_val(s, tag, off, plen) != 0 ? w(s, 1000, check_param_val(s, tag, off, plen)) :
  iterate(check_pad_step, pad, w(w(w(w(s, 1008, off + plen), 1003, r(s, 1003) + tag_dup_bit(tag)), 1001, nxt), 1000, 0)))));

fn tlv_step(s:ints, i:int) -> ints =
  (r(s, 1000) != 0 || r(s, 1001) >= r(s, 1002)) ? s :
  ((r(s, 1001) + 4 > r(s, 1002)) ? w(s, 1000, 6) :
  process_tlv_body(
    s, r(s, 1001), r(s, 1002),
    u16be(s, r(s, 1001)),
    u16be(s, r(s, 1001) + 2),
    (4 - (u16be(s, r(s, 1001) + 2) % 4)) % 4,
    r(s, 1001) + u16be(s, r(s, 1001) + 2) + ((4 - (u16be(s, r(s, 1001) + 2) % 4)) % 4)));

fn check_mandatory(c:int, t:int, mask:int) -> int =
  (c == 1 && t == 1 && has_bit(mask, 256) == 0) ? 12 :
  ((c == 0 && t == 0 && has_bit(mask, 4) == 0) ? 12 :
  ((c == 0 && t == 1 && has_bit(mask, 8) == 0) ? 12 :
  ((c == 2 && t >= 1 && t <= 6 && has_bit(mask, 32) == 0) ? 12 :
  ((c == 2 && t == 5 && has_bit(mask, 512) == 0) ? 12 : 0))));

fn finish_mandatory(s:ints) -> ints =
  r(s, 1000) != 0 ? s :
  (check_mandatory(r(s, 1006), r(s, 1007), r(s, 1003)) != 0 ? w(s, 1000, 12) : s);

fn validate_msg(s:ints, blen:int) -> ints =
  blen < 8 ? w(s, 1000, 1) :
  (r(s, 0) != 1 ? w(s, 1000, 2) :
  (r(s, 1) != 0 ? w(s, 1000, 3) :
  (valid_class_type(r(s, 2), r(s, 3)) == 0 ? w(s, 1000, 4) :
  ((u32hi(s, 4) != 0 || u32lo(s, 4) < 8 || (u32lo(s, 4) % 4) != 0 || u32lo(s, 4) != blen) ? w(s, 1000, 5) :
  finish_mandatory(iterate(tlv_step, blen / 4,
    w(w(w(w(w(w(w(s, 1000, 0), 1001, 8), 1002, u32lo(s, 4)), 1003, 0), 1005, blen), 1006, r(s, 2)), 1007, r(s, 3))))))));

fn rec_chk(s:ints, idx:int, exp:int) -> ints =
  w(w(w(w(w(s,
    2000 + idx, r(s, 1000)),
    1051, r(s, 1051) + 1),
    1052, r(s, 1052) + (r(s, 1000) == exp ? 1 : 0)),
    1053, r(s, 1053) + (r(s, 1000) == exp ? 0 : 1)),
    1054, r(s, 1054) + (r(s, 1000) == 0 ? 1 : 0));

fn run_chk(s:ints, idx:int, blen:int, exp:int) -> ints = rec_chk(validate_msg(s, blen), idx, exp);

fn pkt_0(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 0), 23, 1), 24, 1), 25, 0), 26, 0), 27, 0);
fn chk_0(s:ints) -> ints = run_chk(pkt_0(s), 0, 28, 0);
fn pkt_1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 56), 8, 2), 9, 0), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 7), 16, 0), 17, 6), 18, 0), 19, 8), 20, 0), 21, 0), 22, 0), 23, 100), 24, 0), 25, 19), 26, 0), 27, 8), 28, 0), 29, 0), 30, 0), 31, 55), 32, 2), 33, 16), 34, 0), 35, 21), 36, 0), 37, 1), 38, 2), 39, 3), 40, 0), 41, 4), 42, 5), 43, 6), 44, 3), 45, 2), 46, 1), 47, 15), 48, 104), 49, 101), 50, 108), 51, 108), 52, 111), 53, 0), 54, 0), 55, 0);
fn chk_1(s:ints) -> ints = run_chk(pkt_1(s), 1, 56, 0);
fn pkt_2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 19), 12, 0), 13, 0), 14, 0), 15, 10), 16, 0), 17, 0), 18, 0), 19, 20), 20, 5), 21, 0), 22, 0), 23, 0), 24, 170), 25, 187), 26, 204), 27, 0);
fn chk_2(s:ints) -> ints = run_chk(pkt_2(s), 2, 28, 0);
fn pkt_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 18), 12, 0), 13, 0), 14, 0), 15, 10), 16, 0), 17, 0), 18, 0), 19, 20), 20, 5), 21, 1), 22, 2), 23, 7), 24, 170), 25, 187), 26, 0), 27, 0);
fn chk_3(s:ints) -> ints = run_chk(pkt_3(s), 3, 28, 0);
fn pkt_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 10), 16, 0), 17, 0), 18, 0), 19, 20), 20, 15), 21, 3), 22, 3), 23, 15), 24, 170), 25, 0), 26, 0), 27, 0);
fn chk_4(s:ints) -> ints = run_chk(pkt_4(s), 4, 28, 0);
fn pkt_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 12), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 1);
fn chk_5(s:ints) -> ints = run_chk(pkt_5(s), 5, 16, 0);
fn pkt_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 24), 8, 0), 9, 12), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 7), 16, 0), 17, 7), 18, 0), 19, 8), 20, 100), 21, 105), 22, 97), 23, 103);
fn chk_6(s:ints) -> ints = run_chk(pkt_6(s), 6, 24, 0);
fn pkt_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 13), 10, 0), 11, 8), 12, 0), 13, 1), 14, 0), 15, 2);
fn chk_7(s:ints) -> ints = run_chk(pkt_7(s), 7, 16, 0);
fn pkt_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 18), 10, 0), 11, 8), 12, 0), 13, 0), 14, 18), 15, 52);
fn chk_8(s:ints) -> ints = run_chk(pkt_8(s), 8, 16, 0);
fn pkt_9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 2), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 18), 10, 0), 11, 12), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2);
fn chk_9(s:ints) -> ints = run_chk(pkt_9(s), 9, 20, 0);
fn pkt_10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 5), 4, 0), 5, 0), 6, 0), 7, 24), 8, 0), 9, 18), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 10), 16, 2), 17, 4), 18, 0), 19, 8), 20, 0), 21, 5), 22, 0), 23, 1);
fn chk_10(s:ints) -> ints = run_chk(pkt_10(s), 10, 24, 0);
fn pkt_11(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_11(s:ints) -> ints = run_chk(pkt_11(s), 11, 8, 0);
fn pkt_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 0), 9, 17), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 42), 16, 0), 17, 4), 18, 0), 19, 9), 20, 110), 21, 111), 22, 100), 23, 101), 24, 49), 25, 0), 26, 0), 27, 0);
fn chk_12(s:ints) -> ints = run_chk(pkt_12(s), 12, 28, 0);
fn pkt_13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 3), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 9), 10, 0), 11, 9), 12, 1), 13, 2), 14, 3), 15, 4), 16, 5), 17, 0), 18, 0), 19, 0);
fn chk_13(s:ints) -> ints = run_chk(pkt_13(s), 13, 20, 0);
fn pkt_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 4), 3, 1), 4, 0), 5, 0), 6, 0), 7, 24), 8, 0), 9, 11), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 2), 16, 0), 17, 6), 18, 0), 19, 8), 20, 0), 21, 0), 22, 0), 23, 99);
fn chk_14(s:ints) -> ints = run_chk(pkt_14(s), 14, 24, 0);
fn pkt_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 9), 3, 1), 4, 0), 5, 0), 6, 0), 7, 20), 8, 2), 9, 7), 10, 0), 11, 12), 12, 2), 13, 10), 14, 0), 15, 8), 16, 0), 17, 0), 18, 0), 19, 1);
fn chk_15(s:ints) -> ints = run_chk(pkt_15(s), 15, 20, 0);
fn pkt_16(s:ints) -> ints = s;
fn chk_16(s:ints) -> ints = run_chk(pkt_16(s), 16, 0, 1);
fn pkt_17(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 8);
fn chk_17(s:ints) -> ints = run_chk(pkt_17(s), 17, 7, 1);
fn pkt_18(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_18(s:ints) -> ints = run_chk(pkt_18(s), 18, 8, 2);
fn pkt_19(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 2), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_19(s:ints) -> ints = run_chk(pkt_19(s), 19, 8, 2);
fn pkt_20(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 1), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_20(s:ints) -> ints = run_chk(pkt_20(s), 20, 8, 3);
fn pkt_21(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 5), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_21(s:ints) -> ints = run_chk(pkt_21(s), 21, 8, 4);
fn pkt_22(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 99), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_22(s:ints) -> ints = run_chk(pkt_22(s), 22, 8, 4);
fn pkt_23(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 2), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_23(s:ints) -> ints = run_chk(pkt_23(s), 23, 8, 4);
fn pkt_24(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_24(s:ints) -> ints = run_chk(pkt_24(s), 24, 8, 4);
fn pkt_25(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 7), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_25(s:ints) -> ints = run_chk(pkt_25(s), 25, 8, 4);
fn pkt_26(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 7), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_26(s:ints) -> ints = run_chk(pkt_26(s), 26, 8, 4);
fn pkt_27(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 4), 3, 5), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_27(s:ints) -> ints = run_chk(pkt_27(s), 27, 8, 4);
fn pkt_28(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 9), 3, 5), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_28(s:ints) -> ints = run_chk(pkt_28(s), 28, 8, 4);
fn pkt_29(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 4);
fn chk_29(s:ints) -> ints = run_chk(pkt_29(s), 29, 8, 5);
fn pkt_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 9), 8, 0);
fn chk_30(s:ints) -> ints = run_chk(pkt_30(s), 30, 9, 5);
fn pkt_31(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12);
fn chk_31(s:ints) -> ints = run_chk(pkt_31(s), 31, 8, 5);
fn pkt_32(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 1), 6, 0), 7, 8);
fn chk_32(s:ints) -> ints = run_chk(pkt_32(s), 32, 8, 5);
fn pkt_33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 4), 10, 0), 11, 8);
fn chk_33(s:ints) -> ints = run_chk(pkt_33(s), 33, 12, 6);
fn pkt_34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 4), 10, 0), 11, 3);
fn chk_34(s:ints) -> ints = run_chk(pkt_34(s), 34, 12, 6);
fn pkt_35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 4), 10, 0), 11, 10);
fn chk_35(s:ints) -> ints = run_chk(pkt_35(s), 35, 12, 6);
fn pkt_36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 4), 10, 0), 11, 7), 12, 97), 13, 98), 14, 99), 15, 1);
fn chk_36(s:ints) -> ints = run_chk(pkt_36(s), 36, 16, 7);
fn pkt_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 15), 9, 255), 10, 0), 11, 8), 12, 97), 13, 98), 14, 99), 15, 100);
fn chk_37(s:ints) -> ints = run_chk(pkt_37(s), 37, 16, 8);
fn pkt_38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 3), 3, 1), 4, 0), 5, 0), 6, 0), 7, 24), 8, 0), 9, 6), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 6), 18, 0), 19, 8), 20, 0), 21, 0), 22, 0), 23, 2);
fn chk_38(s:ints) -> ints = run_chk(pkt_38(s), 38, 24, 9);
fn pkt_39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 48), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 0), 23, 1), 24, 97), 25, 0), 26, 0), 27, 0), 28, 2), 29, 16), 30, 0), 31, 17), 32, 0), 33, 0), 34, 0), 35, 1), 36, 0), 37, 0), 38, 0), 39, 2), 40, 5), 41, 2), 42, 0), 43, 1), 44, 98), 45, 0), 46, 0), 47, 0);
fn chk_39(s:ints) -> ints = run_chk(pkt_39(s), 39, 48, 9);
fn pkt_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 4), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 11), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 0);
fn chk_40(s:ints) -> ints = run_chk(pkt_40(s), 40, 16, 10);
fn pkt_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 4), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 11), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 4);
fn chk_41(s:ints) -> ints = run_chk(pkt_41(s), 41, 16, 10);
fn pkt_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 4), 3, 1), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 6), 10, 0), 11, 10), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 0);
fn chk_42(s:ints) -> ints = run_chk(pkt_42(s), 42, 20, 10);
fn pkt_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 24), 8, 2), 9, 16), 10, 0), 11, 16), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 0), 23, 1);
fn chk_43(s:ints) -> ints = run_chk(pkt_43(s), 43, 24, 11);
fn pkt_44(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 1), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 0), 23, 1), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_44(s:ints) -> ints = run_chk(pkt_44(s), 44, 28, 11);
fn pkt_45(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 0), 23, 1), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_45(s:ints) -> ints = run_chk(pkt_45(s), 45, 28, 11);
fn pkt_46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 0), 20, 5), 21, 2), 22, 0), 23, 1), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_46(s:ints) -> ints = run_chk(pkt_46(s), 46, 28, 11);
fn pkt_47(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 16), 21, 2), 22, 0), 23, 1), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_47(s:ints) -> ints = run_chk(pkt_47(s), 47, 28, 11);
fn pkt_48(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 4), 22, 0), 23, 1), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_48(s:ints) -> ints = run_chk(pkt_48(s), 48, 28, 11);
fn pkt_49(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 4), 23, 1), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_49(s:ints) -> ints = run_chk(pkt_49(s), 49, 28, 11);
fn pkt_50(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 28), 8, 2), 9, 16), 10, 0), 11, 17), 12, 0), 13, 0), 14, 0), 15, 1), 16, 0), 17, 0), 18, 0), 19, 2), 20, 5), 21, 2), 22, 0), 23, 16), 24, 120), 25, 0), 26, 0), 27, 0);
fn chk_50(s:ints) -> ints = run_chk(pkt_50(s), 50, 28, 11);
fn pkt_51(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 1), 3, 1), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 6), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 1);
fn chk_51(s:ints) -> ints = run_chk(pkt_51(s), 51, 16, 12);
fn pkt_52(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_52(s:ints) -> ints = run_chk(pkt_52(s), 52, 8, 12);
fn pkt_53(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_53(s:ints) -> ints = run_chk(pkt_53(s), 53, 8, 12);
fn pkt_54(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_54(s:ints) -> ints = run_chk(pkt_54(s), 54, 8, 12);
fn pkt_55(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 2), 3, 5), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 18), 10, 0), 11, 8), 12, 0), 13, 0), 14, 0), 15, 1);
fn chk_55(s:ints) -> ints = run_chk(pkt_55(s), 55, 16, 12);

fn run_all(s:ints) -> ints = chk_55(chk_54(chk_53(chk_52(chk_51(chk_50(chk_49(chk_48(chk_47(chk_46(chk_45(chk_44(chk_43(chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_9(chk_8(chk_7(chk_6(chk_5(chk_4(chk_3(chk_2(chk_1(chk_0(w(w(w(w(s, 1051, 0), 1052, 0), 1053, 0), 1054, 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))));

fn write_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 7936, r(s, 1053)), 7937, r(s, 1051)), 7938, r(s, 1052)), 7939, r(s, 1053)), 7940, r(s, 1054)), 7941, 1), 7942, 1295209793), 7943, r(s, 1051) == r(s, 1052) ? 1 : 0);

fn main(s:ints) -> ints = write_summary(run_all(s));
