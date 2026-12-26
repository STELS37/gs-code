// ISO 13400-2 DoIP & ISO 14229 UDS Security Guard (Pure-GS zero-libc)
// Strict linear s:ints, zero recursion, zero bit-31 shifts.
// Layout:
//   s[0..511]     packet bytes (0..255)
//   s[1040..1045] scratch (1040=last_fail, 1042=passed)
//   s[7936..7943] summary (overall_ok, passed, total, last_fail, doip_ok, uds_ok, sec_ok, magic 1146046800)
//   s[7944..7987] check flags 1..44

fn bget(s:ints, i:int) -> int = ints_get(s, i, 0);
fn u16be(s:ints, i:int) -> int = bget(s, i) * 256 + bget(s, i + 1);

fn addr_valid(a:int) -> int =
  a >= 1 ? (a <= 65534 ? 1 : 0) : 0;

fn ptype_allowed(pt:int) -> int =
  (pt >= 1 ? (pt <= 8 ? 1 : 0) : 0) == 1 ? 1 :
  (pt >= 16385 ? (pt <= 16388 ? 1 : 0) : 0) == 1 ? 1 :
  (pt >= 32769 ? (pt <= 32771 ? 1 : 0) : 0) == 1 ? 1 :
  0;

// --- UDS ISO 14229 strict read-only policy ---
fn uds_rdtc_sub_ok(sub:int) -> int =
  sub == 1 ? 1 :
  sub == 2 ? 1 :
  sub == 4 ? 1 :
  sub == 6 ? 1 :
  sub == 10 ? 1 : 0;

fn uds_nrc_ok(nrc:int) -> int =
  nrc >= 16 ? (nrc <= 159 ? 1 : 0) : 0;

fn uds_pos_resp_ok(sid:int, ulen:int) -> int =
  ulen < 2 ? 0 :
  sid == 80 ? 1 :
  sid == 98 ? 1 :
  sid == 89 ? 1 :
  sid == 126 ? 1 :
  sid == 103 ? 1 : 0;

fn check_uds(s:ints, off:int, ulen:int) -> int =
  ulen <= 0 ? 0 :
  bget(s, off) == 16  ? (ulen == 2 ? ((bget(s, off + 1) == 1 ? 1 : (bget(s, off + 1) == 3 ? 1 : 0))) : 0) :
  bget(s, off) == 34  ? (ulen >= 3 ? (((ulen - 1) % 2) == 0 ? 1 : 0) : 0) :
  bget(s, off) == 25  ? (ulen >= 2 ? uds_rdtc_sub_ok(bget(s, off + 1)) : 0) :
  bget(s, off) == 62  ? (ulen == 2 ? ((bget(s, off + 1) == 0 ? 1 : (bget(s, off + 1) == 128 ? 1 : 0))) : 0) :
  bget(s, off) == 39  ? (ulen >= 2 ? ((bget(s, off + 1) >= 1 ? (bget(s, off + 1) <= 66 ? 1 : 0) : 0)) : 0) :
  bget(s, off) == 127 ? (ulen == 3 ? ((bget(s, off + 1) != 0 ? (bget(s, off + 1) != 127 ? uds_nrc_ok(bget(s, off + 2)) : 0) : 0)) : 0) :
  uds_pos_resp_ok(bget(s, off), ulen);

// --- DoIP payload validators ---
fn check_vid_ann(s:ints, plen:int) -> int =
  (plen == 32 ? 1 : (plen == 33 ? 1 : 0)) == 0 ? 0 :
  addr_valid(u16be(s, 25));

fn check_route_act_req(s:ints, plen:int) -> int =
  (plen == 7 ? 1 : (plen == 11 ? 1 : 0)) == 0 ? 0 :
  addr_valid(u16be(s, 8)) == 0 ? 0 :
  (bget(s, 10) == 0 ? 1 : (bget(s, 10) == 1 ? 1 : (bget(s, 10) == 224 ? 1 : 0)));

fn route_resp_code_ok(c:int) -> int =
  c <= 11 ? 1 :
  (c == 16 ? 1 : (c == 17 ? 1 : 0));

fn check_route_act_resp(s:ints, plen:int) -> int =
  (plen == 9 ? 1 : (plen == 13 ? 1 : 0)) == 0 ? 0 :
  addr_valid(u16be(s, 8)) == 0 ? 0 :
  addr_valid(u16be(s, 10)) == 0 ? 0 :
  route_resp_code_ok(bget(s, 12));

fn check_diag_msg(s:ints, plen:int) -> int =
  plen < 5 ? 0 :
  addr_valid(u16be(s, 8)) == 0 ? 0 :
  addr_valid(u16be(s, 10)) == 0 ? 0 :
  u16be(s, 8) == u16be(s, 10) ? 0 :
  check_uds(s, 12, plen - 4);

fn check_diag_ack(s:ints, plen:int) -> int =
  plen < 5 ? 0 :
  addr_valid(u16be(s, 8)) == 0 ? 0 :
  addr_valid(u16be(s, 10)) == 0 ? 0 :
  bget(s, 12) == 0 ? 1 : 0;

fn check_diag_nack(s:ints, plen:int) -> int =
  plen < 5 ? 0 :
  addr_valid(u16be(s, 8)) == 0 ? 0 :
  addr_valid(u16be(s, 10)) == 0 ? 0 :
  (bget(s, 12) >= 2 ? (bget(s, 12) <= 8 ? 1 : 0) : 0);

fn check_payload(s:ints, pt:int, plen:int) -> int =
  pt == 1     ? (plen == 0 ? 1 : 0) :
  pt == 2     ? (plen == 6 ? 1 : 0) :
  pt == 3     ? (plen == 17 ? 1 : 0) :
  pt == 4     ? check_vid_ann(s, plen) :
  pt == 5     ? check_route_act_req(s, plen) :
  pt == 6     ? check_route_act_resp(s, plen) :
  pt == 16385 ? (plen == 0 ? 1 : 0) :
  pt == 16386 ? (plen == 2 ? addr_valid(u16be(s, 8)) : 0) :
  pt == 32769 ? check_diag_msg(s, plen) :
  pt == 32770 ? check_diag_ack(s, plen) :
  pt == 32771 ? check_diag_nack(s, plen) :
  1;

// --- Top-level DoIP ISO 13400-2 validator ---
fn __doip_len_check(s:ints, pkt_len:int, pt:int) -> int =
  bget(s, 4) != 0 ? 0 :
  bget(s, 5) != 0 ? 0 :
  u16be(s, 6) > 4096 ? 0 :
  8 + u16be(s, 6) != pkt_len ? 0 :
  check_payload(s, pt, u16be(s, 6));

fn validate_doip(s:ints, pkt_len:int) -> int =
  pkt_len < 8 ? 0 :
  pkt_len > 512 ? 0 :
  bget(s, 0) != 2 ? 0 :
  bget(s, 1) != 253 ? 0 :
  (bget(s, 0) + bget(s, 1)) != 255 ? 0 :
  ptype_allowed(u16be(s, 2)) == 0 ? 0 :
  __doip_len_check(s, pkt_len, u16be(s, 2));

fn rec(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7943 + idx, ok);


// Check 1: pos_vid_req (expect 1, len=8)
fn __ld_1(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0);

fn __chk_1_eval(s:ints) -> ints =
  validate_doip(s, 8) == 1 ? rec(s, 1, 1) : rec(s, 1, 0);
fn __chk_1(s:ints) -> ints =
  __chk_1_eval(__ld_1(s));
// Check 2: pos_vid_eid (expect 1, len=14)
fn __ld_2(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 2), 4, 0), 5, 0), 6, 0), 7, 6), 8, 1), 9, 2), 10, 3), 11, 4), 12, 5), 13, 6);

fn __chk_2_eval(s:ints) -> ints =
  validate_doip(s, 14) == 1 ? rec(s, 2, 1) : rec(s, 2, 0);
fn __chk_2(s:ints) -> ints =
  __chk_2_eval(__ld_2(s));
// Check 3: pos_vid_vin (expect 1, len=25)
fn __ld_3(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 3), 4, 0), 5, 0), 6, 0), 7, 17), 8, 87), 9, 86), 10, 87), 11, 90), 12, 90), 13, 90), 14, 49), 15, 74), 16, 90), 17, 51), 18, 87), 19, 51), 20, 56), 21, 54), 22, 55), 23, 53), 24, 50);

fn __chk_3_eval(s:ints) -> ints =
  validate_doip(s, 25) == 1 ? rec(s, 3, 1) : rec(s, 3, 0);
fn __chk_3(s:ints) -> ints =
  __chk_3_eval(__ld_3(s));
// Check 4: pos_vid_ann (expect 1, len=40)
fn __ld_4(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 4), 4, 0), 5, 0), 6, 0), 7, 32), 8, 87), 9, 86), 10, 87), 11, 90), 12, 90), 13, 90), 14, 49), 15, 74), 16, 90), 17, 51), 18, 87), 19, 51), 20, 56), 21, 54), 22, 55), 23, 53), 24, 50), 25, 0), 26, 16), 27, 1), 28, 2), 29, 3), 30, 4), 31, 5), 32, 6), 33, 17), 34, 34), 35, 51), 36, 68), 37, 85), 38, 102), 39, 0);

fn __chk_4_eval(s:ints) -> ints =
  validate_doip(s, 40) == 1 ? rec(s, 4, 1) : rec(s, 4, 0);
fn __chk_4(s:ints) -> ints =
  __chk_4_eval(__ld_4(s));
// Check 5: pos_route_act_req (expect 1, len=15)
fn __ld_5(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 5), 4, 0), 5, 0), 6, 0), 7, 7), 8, 14), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0);

fn __chk_5_eval(s:ints) -> ints =
  validate_doip(s, 15) == 1 ? rec(s, 5, 1) : rec(s, 5, 0);
fn __chk_5(s:ints) -> ints =
  __chk_5_eval(__ld_5(s));
// Check 6: pos_route_act_resp (expect 1, len=17)
fn __ld_6(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 6), 4, 0), 5, 0), 6, 0), 7, 9), 8, 14), 9, 0), 10, 0), 11, 16), 12, 16), 13, 0), 14, 0), 15, 0), 16, 0);

fn __chk_6_eval(s:ints) -> ints =
  validate_doip(s, 17) == 1 ? rec(s, 6, 1) : rec(s, 6, 0);
fn __chk_6(s:ints) -> ints =
  __chk_6_eval(__ld_6(s));
// Check 7: pos_alive_req (expect 1, len=8)
fn __ld_7(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 64), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0);

fn __chk_7_eval(s:ints) -> ints =
  validate_doip(s, 8) == 1 ? rec(s, 7, 1) : rec(s, 7, 0);
fn __chk_7(s:ints) -> ints =
  __chk_7_eval(__ld_7(s));
// Check 8: pos_alive_resp (expect 1, len=10)
fn __ld_8(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 64), 3, 2), 4, 0), 5, 0), 6, 0), 7, 2), 8, 14), 9, 0);

fn __chk_8_eval(s:ints) -> ints =
  validate_doip(s, 10) == 1 ? rec(s, 8, 1) : rec(s, 8, 0);
fn __chk_8(s:ints) -> ints =
  __chk_8_eval(__ld_8(s));
// Check 9: pos_uds_session_default (expect 1, len=14)
fn __ld_9(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 16), 13, 1);

fn __chk_9_eval(s:ints) -> ints =
  validate_doip(s, 14) == 1 ? rec(s, 9, 1) : rec(s, 9, 0);
fn __chk_9(s:ints) -> ints =
  __chk_9_eval(__ld_9(s));
// Check 10: pos_uds_session_ext (expect 1, len=14)
fn __ld_10(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 16), 13, 3);

fn __chk_10_eval(s:ints) -> ints =
  validate_doip(s, 14) == 1 ? rec(s, 10, 1) : rec(s, 10, 0);
fn __chk_10(s:ints) -> ints =
  __chk_10_eval(__ld_10(s));
// Check 11: pos_uds_rdbi_one (expect 1, len=15)
fn __ld_11(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 7), 8, 14), 9, 0), 10, 0), 11, 16), 12, 34), 13, 241), 14, 144);

fn __chk_11_eval(s:ints) -> ints =
  validate_doip(s, 15) == 1 ? rec(s, 11, 1) : rec(s, 11, 0);
fn __chk_11(s:ints) -> ints =
  __chk_11_eval(__ld_11(s));
// Check 12: pos_uds_rdbi_two (expect 1, len=17)
fn __ld_12(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 9), 8, 14), 9, 0), 10, 0), 11, 16), 12, 34), 13, 241), 14, 144), 15, 241), 16, 135);

fn __chk_12_eval(s:ints) -> ints =
  validate_doip(s, 17) == 1 ? rec(s, 12, 1) : rec(s, 12, 0);
fn __chk_12(s:ints) -> ints =
  __chk_12_eval(__ld_12(s));
// Check 13: pos_uds_rdtc (expect 1, len=15)
fn __ld_13(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 7), 8, 14), 9, 0), 10, 0), 11, 16), 12, 25), 13, 2), 14, 255);

fn __chk_13_eval(s:ints) -> ints =
  validate_doip(s, 15) == 1 ? rec(s, 13, 1) : rec(s, 13, 0);
fn __chk_13(s:ints) -> ints =
  __chk_13_eval(__ld_13(s));
// Check 14: pos_uds_tester_present (expect 1, len=14)
fn __ld_14(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 62), 13, 128);

fn __chk_14_eval(s:ints) -> ints =
  validate_doip(s, 14) == 1 ? rec(s, 14, 1) : rec(s, 14, 0);
fn __chk_14(s:ints) -> ints =
  __chk_14_eval(__ld_14(s));
// Check 15: pos_uds_sec_access (expect 1, len=14)
fn __ld_15(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 39), 13, 1);

fn __chk_15_eval(s:ints) -> ints =
  validate_doip(s, 14) == 1 ? rec(s, 15, 1) : rec(s, 15, 0);
fn __chk_15(s:ints) -> ints =
  __chk_15_eval(__ld_15(s));
// Check 16: pos_uds_nrc_7f (expect 1, len=15)
fn __ld_16(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 7), 8, 0), 9, 16), 10, 14), 11, 0), 12, 127), 13, 34), 14, 49);

fn __chk_16_eval(s:ints) -> ints =
  validate_doip(s, 15) == 1 ? rec(s, 16, 1) : rec(s, 16, 0);
fn __chk_16(s:ints) -> ints =
  __chk_16_eval(__ld_16(s));
// Check 17: pos_diag_ack (expect 1, len=13)
fn __ld_17(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 2), 4, 0), 5, 0), 6, 0), 7, 5), 8, 0), 9, 16), 10, 14), 11, 0), 12, 0);

fn __chk_17_eval(s:ints) -> ints =
  validate_doip(s, 13) == 1 ? rec(s, 17, 1) : rec(s, 17, 0);
fn __chk_17(s:ints) -> ints =
  __chk_17_eval(__ld_17(s));
// Check 18: neg_empty (expect 0, len=0)
fn __ld_18(s:ints) -> ints = s;

fn __chk_18_eval(s:ints) -> ints =
  validate_doip(s, 0) == 0 ? rec(s, 18, 1) : rec(s, 18, 0);
fn __chk_18(s:ints) -> ints =
  __chk_18_eval(__ld_18(s));
// Check 19: neg_short_hdr (expect 0, len=6)
fn __ld_19(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 1), 4, 0), 5, 0);

fn __chk_19_eval(s:ints) -> ints =
  validate_doip(s, 6) == 0 ? rec(s, 19, 1) : rec(s, 19, 0);
fn __chk_19(s:ints) -> ints =
  __chk_19_eval(__ld_19(s));
// Check 20: neg_bad_ver_03 (expect 0, len=8)
fn __ld_20(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 3), 1, 252), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0);

fn __chk_20_eval(s:ints) -> ints =
  validate_doip(s, 8) == 0 ? rec(s, 20, 1) : rec(s, 20, 0);
fn __chk_20(s:ints) -> ints =
  __chk_20_eval(__ld_20(s));
// Check 21: neg_bad_inv (expect 0, len=8)
fn __ld_21(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 254), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0);

fn __chk_21_eval(s:ints) -> ints =
  validate_doip(s, 8) == 0 ? rec(s, 21, 1) : rec(s, 21, 0);
fn __chk_21(s:ints) -> ints =
  __chk_21_eval(__ld_21(s));
// Check 22: neg_unknown_ptype_0000 (expect 0, len=8)
fn __ld_22(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0);

fn __chk_22_eval(s:ints) -> ints =
  validate_doip(s, 8) == 0 ? rec(s, 22, 1) : rec(s, 22, 0);
fn __chk_22(s:ints) -> ints =
  __chk_22_eval(__ld_22(s));
// Check 23: neg_unknown_ptype_9999 (expect 0, len=8)
fn __ld_23(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 153), 3, 153), 4, 0), 5, 0), 6, 0), 7, 0);

fn __chk_23_eval(s:ints) -> ints =
  validate_doip(s, 8) == 0 ? rec(s, 23, 1) : rec(s, 23, 0);
fn __chk_23(s:ints) -> ints =
  __chk_23_eval(__ld_23(s));
// Check 24: neg_len_truncated (expect 0, len=9)
fn __ld_24(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 64), 3, 2), 4, 0), 5, 0), 6, 0), 7, 2), 8, 14);

fn __chk_24_eval(s:ints) -> ints =
  validate_doip(s, 9) == 0 ? rec(s, 24, 1) : rec(s, 24, 0);
fn __chk_24(s:ints) -> ints =
  __chk_24_eval(__ld_24(s));
// Check 25: neg_len_trailing (expect 0, len=9)
fn __ld_25(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 64), 3, 1), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0);

fn __chk_25_eval(s:ints) -> ints =
  validate_doip(s, 9) == 0 ? rec(s, 25, 1) : rec(s, 25, 0);
fn __chk_25(s:ints) -> ints =
  __chk_25_eval(__ld_25(s));
// Check 26: neg_len_dos_4097 (expect 0, len=8)
fn __ld_26(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 16), 7, 1);

fn __chk_26_eval(s:ints) -> ints =
  validate_doip(s, 8) == 0 ? rec(s, 26, 1) : rec(s, 26, 0);
fn __chk_26(s:ints) -> ints =
  __chk_26_eval(__ld_26(s));
// Check 27: neg_len_high_u32 (expect 0, len=8)
fn __ld_27(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 128), 5, 0), 6, 0), 7, 1);

fn __chk_27_eval(s:ints) -> ints =
  validate_doip(s, 8) == 0 ? rec(s, 27, 1) : rec(s, 27, 0);
fn __chk_27(s:ints) -> ints =
  __chk_27_eval(__ld_27(s));
// Check 28: neg_vid_nonempty (expect 0, len=9)
fn __ld_28(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 1), 8, 0);

fn __chk_28_eval(s:ints) -> ints =
  validate_doip(s, 9) == 0 ? rec(s, 28, 1) : rec(s, 28, 0);
fn __chk_28(s:ints) -> ints =
  __chk_28_eval(__ld_28(s));
// Check 29: neg_route_sa_zero (expect 0, len=15)
fn __ld_29(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 0), 3, 5), 4, 0), 5, 0), 6, 0), 7, 7), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0);

fn __chk_29_eval(s:ints) -> ints =
  validate_doip(s, 15) == 0 ? rec(s, 29, 1) : rec(s, 29, 0);
fn __chk_29(s:ints) -> ints =
  __chk_29_eval(__ld_29(s));
// Check 30: neg_diag_ta_bcast (expect 0, len=14)
fn __ld_30(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 255), 11, 255), 12, 62), 13, 0);

fn __chk_30_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 30, 1) : rec(s, 30, 0);
fn __chk_30(s:ints) -> ints =
  __chk_30_eval(__ld_30(s));
// Check 31: neg_diag_sa_eq_ta (expect 0, len=14)
fn __ld_31(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 14), 11, 0), 12, 62), 13, 0);

fn __chk_31_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 31, 1) : rec(s, 31, 0);
fn __chk_31(s:ints) -> ints =
  __chk_31_eval(__ld_31(s));
// Check 32: neg_uds_empty (expect 0, len=12)
fn __ld_32(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 4), 8, 14), 9, 0), 10, 0), 11, 16);

fn __chk_32_eval(s:ints) -> ints =
  validate_doip(s, 12) == 0 ? rec(s, 32, 1) : rec(s, 32, 0);
fn __chk_32(s:ints) -> ints =
  __chk_32_eval(__ld_32(s));
// Check 33: neg_uds_write_did_2e (expect 0, len=16)
fn __ld_33(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 14), 9, 0), 10, 0), 11, 16), 12, 46), 13, 241), 14, 144), 15, 65);

fn __chk_33_eval(s:ints) -> ints =
  validate_doip(s, 16) == 0 ? rec(s, 33, 1) : rec(s, 33, 0);
fn __chk_33(s:ints) -> ints =
  __chk_33_eval(__ld_33(s));
// Check 34: neg_uds_routine_31 (expect 0, len=16)
fn __ld_34(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 14), 9, 0), 10, 0), 11, 16), 12, 49), 13, 1), 14, 255), 15, 0);

fn __chk_34_eval(s:ints) -> ints =
  validate_doip(s, 16) == 0 ? rec(s, 34, 1) : rec(s, 34, 0);
fn __chk_34(s:ints) -> ints =
  __chk_34_eval(__ld_34(s));
// Check 35: neg_uds_req_dl_34 (expect 0, len=19)
fn __ld_35(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 11), 8, 14), 9, 0), 10, 0), 11, 16), 12, 52), 13, 0), 14, 68), 15, 0), 16, 0), 17, 0), 18, 0);

fn __chk_35_eval(s:ints) -> ints =
  validate_doip(s, 19) == 0 ? rec(s, 35, 1) : rec(s, 35, 0);
fn __chk_35(s:ints) -> ints =
  __chk_35_eval(__ld_35(s));
// Check 36: neg_uds_transfer_36 (expect 0, len=16)
fn __ld_36(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8), 8, 14), 9, 0), 10, 0), 11, 16), 12, 54), 13, 1), 14, 170), 15, 187);

fn __chk_36_eval(s:ints) -> ints =
  validate_doip(s, 16) == 0 ? rec(s, 36, 1) : rec(s, 36, 0);
fn __chk_36(s:ints) -> ints =
  __chk_36_eval(__ld_36(s));
// Check 37: neg_uds_exit_37 (expect 0, len=13)
fn __ld_37(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 5), 8, 14), 9, 0), 10, 0), 11, 16), 12, 55);

fn __chk_37_eval(s:ints) -> ints =
  validate_doip(s, 13) == 0 ? rec(s, 37, 1) : rec(s, 37, 0);
fn __chk_37(s:ints) -> ints =
  __chk_37_eval(__ld_37(s));
// Check 38: neg_uds_write_mem_3d (expect 0, len=20)
fn __ld_38(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 14), 9, 0), 10, 0), 11, 16), 12, 61), 13, 20), 14, 0), 15, 0), 16, 0), 17, 0), 18, 1), 19, 255);

fn __chk_38_eval(s:ints) -> ints =
  validate_doip(s, 20) == 0 ? rec(s, 38, 1) : rec(s, 38, 0);
fn __chk_38(s:ints) -> ints =
  __chk_38_eval(__ld_38(s));
// Check 39: neg_uds_prog_session_02 (expect 0, len=14)
fn __ld_39(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 16), 13, 2);

fn __chk_39_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 39, 1) : rec(s, 39, 0);
fn __chk_39(s:ints) -> ints =
  __chk_39_eval(__ld_39(s));
// Check 40: neg_uds_rdbi_odd_len (expect 0, len=14)
fn __ld_40(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 34), 13, 241);

fn __chk_40_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 40, 1) : rec(s, 40, 0);
fn __chk_40(s:ints) -> ints =
  __chk_40_eval(__ld_40(s));
// Check 41: neg_uds_tp_bad_subfn (expect 0, len=14)
fn __ld_41(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 62), 13, 1);

fn __chk_41_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 41, 1) : rec(s, 41, 0);
fn __chk_41(s:ints) -> ints =
  __chk_41_eval(__ld_41(s));
// Check 42: neg_uds_rdtc_bad_subfn (expect 0, len=14)
fn __ld_42(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 14), 9, 0), 10, 0), 11, 16), 12, 25), 13, 15);

fn __chk_42_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 42, 1) : rec(s, 42, 0);
fn __chk_42(s:ints) -> ints =
  __chk_42_eval(__ld_42(s));
// Check 43: neg_uds_nrc_short (expect 0, len=14)
fn __ld_43(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 6), 8, 0), 9, 16), 10, 14), 11, 0), 12, 127), 13, 34);

fn __chk_43_eval(s:ints) -> ints =
  validate_doip(s, 14) == 0 ? rec(s, 43, 1) : rec(s, 43, 0);
fn __chk_43(s:ints) -> ints =
  __chk_43_eval(__ld_43(s));
// Check 44: neg_uds_nrc_bad_code (expect 0, len=15)
fn __ld_44(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 2), 1, 253), 2, 128), 3, 1), 4, 0), 5, 0), 6, 0), 7, 7), 8, 0), 9, 16), 10, 14), 11, 0), 12, 127), 13, 34), 14, 0);

fn __chk_44_eval(s:ints) -> ints =
  validate_doip(s, 15) == 0 ? rec(s, 44, 1) : rec(s, 44, 0);
fn __chk_44(s:ints) -> ints =
  __chk_44_eval(__ld_44(s));
fn __run_b0(s:ints) -> ints = __chk_8(__chk_7(__chk_6(__chk_5(__chk_4(__chk_3(__chk_2(__chk_1(s))))))));
fn __run_b1(s:ints) -> ints = __chk_16(__chk_15(__chk_14(__chk_13(__chk_12(__chk_11(__chk_10(__chk_9(s))))))));
fn __run_b2(s:ints) -> ints = __chk_24(__chk_23(__chk_22(__chk_21(__chk_20(__chk_19(__chk_18(__chk_17(s))))))));
fn __run_b3(s:ints) -> ints = __chk_32(__chk_31(__chk_30(__chk_29(__chk_28(__chk_27(__chk_26(__chk_25(s))))))));
fn __run_b4(s:ints) -> ints = __chk_40(__chk_39(__chk_38(__chk_37(__chk_36(__chk_35(__chk_34(__chk_33(s))))))));
fn __run_b5(s:ints) -> ints = __chk_44(__chk_43(__chk_42(__chk_41(s))));
fn __run_all(s:ints) -> ints = __run_b5(__run_b4(__run_b3(__run_b2(__run_b1(__run_b0(s))))));
fn __sum_step(s:ints, k:int) -> ints =
  ints_get(s, 7944 + k, 0) == 1 ? ints_set(s, 1042, ints_get(s, 1042, 0) + 1) : s;
fn __last_fail_step(s:ints, k:int) -> ints =
  ints_get(s, 7944 + k, 0) == 0 ? ints_set(s, 1040, k + 1) : s;
fn __write_summary(s:ints, p:int, lf:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    7936, p == 44 ? 1 : 0),
    7937, p),
    7938, 44),
    7939, lf),
    7940, p == 44 ? 1 : 0),
    7941, p == 44 ? 1 : 0),
    7942, p == 44 ? 1 : 0),
    7943, 1146046800);
fn __fin_w(s:ints) -> ints =
  __write_summary(s, ints_get(s, 1042, 0), ints_get(s, 1040, 0));
fn __finalize(s:ints) -> ints =
  __fin_w(iterate(__last_fail_step, 44, iterate(__sum_step, 44, ints_set(ints_set(s, 1040, 0), 1042, 0))));
fn main(s:ints) -> ints =
  __finalize(__run_all(s));
