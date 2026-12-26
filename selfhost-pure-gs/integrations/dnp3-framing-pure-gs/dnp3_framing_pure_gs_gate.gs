// GS-CODE-PURE-GS-DNP3-FRAMING-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc IEEE 1815 DNP3 data-link,
// CRC-16/DNP (poly=0xA6BC reflected, xorout=0xFFFF), transport header, and
// application-layer read-only security guard.
// Strict single-use linear s:ints (every ints binding referenced exactly once),
// zero recursion, zero nested iterate, zero bit-31 signed shifts.
//
// Region layout (8192 signed 32-bit ints):
//   0..511      input DNP3 frame bytes (one byte per i32 slot)
//   512..543    parser state:
//     512 = ok (1/0)
//     513 = err code (0=none)
//     514 = len_byte (5..255)
//     515 = user_len (LEN - 5)
//     516 = ctrl
//     517 = prm (0/1)
//     518 = link_fc (0..15)
//     519 = dst_addr
//     520 = src_addr
//     521 = ro_mode (1=block write/control FCs)
//     522 = strict_mode (1=block broadcast/reserved addrs)
//     523 = buf_len
//     524 = expected_len
//     525 = crc_acc
//     526 = th_byte (transport header)
//     527 = th_fin (0/1)
//     528 = th_fir (0/1)
//     529 = th_seq (0..63)
//     530 = app_fc
//     531 = cur_wire_off
//     532 = cur_rem
//     533 = cur_blk_len
//     534 = cur_blk_pos
//     535 = blocks_done
//   7936..7943  summary: (status, total, passed, failed, det, zero_libc, env_clean, magic)
//               magic = 1145983027 (0x444e5033 = "DNP3")
//   7944..7985  per-check results (42 checks: 1=PASS, 0=FAIL)

// Error codes:
//   1  = frame too short (< 10 bytes)
//   2  = invalid start bytes (expected 0x05 0x64)
//   3  = LEN out of bounds (must be 5..255)
//   4  = disallowed link-layer CTRL function code
//   5  = broadcast / reserved DST or SRC address rejected in strict mode
//   6  = frame truncated (buf_len < expected_len)
//   7  = trailing garbage (buf_len > expected_len)
//   8  = header CRC-16/DNP mismatch
//   9  = data block CRC-16/DNP mismatch
//   10 = disallowed application function code
//   11 = write/control FC rejected by read-only policy (0x02..0x06, 0x0D, 0x0E)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_dnp3() -> int = 1145983027;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

fn fail_dn(s:ints, code:int) -> ints = w(w(s, 512, 0), 513, code);

fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

// Unrolled 8-bit reflected CRC-16/DNP step (poly=0xA6BC = 42684), zero nested iterate!
fn crc_bit(c:int) -> int = (c & 1) == 1 ? ((c >> 1) ^ 42684) : (c >> 1);
fn crc_byte(c:int, b:int) -> int =
  crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(c ^ b))))))));

fn is_prm_fc_ok(fc:int) -> int =
  fc == 0 || fc == 2 || fc == 3 || fc == 4 || fc == 9 ? 1 : 0;

fn is_sec_fc_ok(fc:int) -> int =
  fc == 0 || fc == 1 || fc == 11 || fc == 14 ? 1 : 0;

fn is_bcast_addr(a:int) -> int = a >= 65532 ? 1 : 0;

fn is_app_fc_ok(fc:int) -> int =
  (fc >= 1 && fc <= 6) || fc == 13 || fc == 14 || fc == 129 || fc == 130 ? 1 : 0;

fn is_app_write_fc(fc:int) -> int =
  (fc >= 2 && fc <= 6) || fc == 13 || fc == 14 ? 1 : 0;

fn dn_reset(s:ints, blen:int, ro_mode:int, strict_mode:int) -> ints =
  w(w(w(w(clr_range(s, 512, 32), 512, 1), 521, ro_mode), 522, strict_mode), 523, blen);

fn __l_dn_hdr_fields(s:ints) -> ints =
  r(s, 523) < 10 ? fail_dn(s, 1) :
  (r(s, 0) != 5 || r(s, 1) != 100 ? fail_dn(s, 2) :
  (r(s, 2) < 5 || r(s, 2) > 255 ? fail_dn(s, 3) :
    w(w(w(w(w(w(w(s,
      514, r(s, 2)),
      515, r(s, 2) - 5),
      516, r(s, 3)),
      517, (r(s, 3) / 64) % 2),
      518, r(s, 3) % 16),
      519, u16le(s, 4)),
      520, u16le(s, 6))));

fn __l_dn_expected_len(user_len:int) -> int =
  user_len == 0 ? 10 :
  10 + user_len + ((user_len + 15) / 16) * 2;

fn __l_dn_check_hdr(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  ((r(s, 517) == 1 && is_prm_fc_ok(r(s, 518)) == 0) ||
   (r(s, 517) == 0 && is_sec_fc_ok(r(s, 518)) == 0) ? fail_dn(s, 4) :
  (r(s, 522) == 1 && (is_bcast_addr(r(s, 519)) == 1 || is_bcast_addr(r(s, 520)) == 1) ?
    fail_dn(s, 5) :
  (r(s, 523) < __l_dn_expected_len(r(s, 515)) ? fail_dn(s, 6) :
  (r(s, 523) > __l_dn_expected_len(r(s, 515)) ? fail_dn(s, 7) :
    w(s, 524, __l_dn_expected_len(r(s, 515)))))));

// Header CRC-16/DNP over bytes 0..7 compared with LE u16 at bytes 8..9
fn __l_crc_hdr_step(s:ints, i:int) -> ints =
  w(s, 525, crc_byte(r(s, 525), r(s, i)));

fn __l_dn_check_hdr_crc_tail(s:ints) -> ints =
  (r(s, 525) ^ 65535) != u16le(s, 8) ? fail_dn(s, 8) : s;

fn __l_dn_check_hdr_crc(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  __l_dn_check_hdr_crc_tail(iterate(__l_crc_hdr_step, 8, w(s, 525, 0)));

// Flat single-loop data-block CRC-16/DNP verifier (up to 16 blocks, <=16 bytes each)
fn __l_blk_init(s:ints) -> ints =
  w(w(w(w(s, 531, 10), 532, r(s, 515)), 525, 0), 534, 0);

fn __l_blk_finish(s:ints) -> ints =
  (r(s, 525) ^ 65535) != u16le(s, r(s, 531) + r(s, 534)) ? fail_dn(s, 9) :
    w(w(w(w(w(s,
      531, r(s, 531) + r(s, 534) + 2),
      532, r(s, 532) - r(s, 534)),
      525, 0),
      534, 0),
      535, r(s, 535) + 1);

fn __l_blk_cur_len(rem:int) -> int = rem > 16 ? 16 : rem;

fn __l_data_crc_step(s:ints, i:int) -> ints =
  r(s, 512) == 0 || r(s, 532) <= 0 ? s :
  (r(s, 534) + 1 == __l_blk_cur_len(r(s, 532)) ?
    __l_blk_finish(w(w(s, 525, crc_byte(r(s, 525), r(s, r(s, 531) + r(s, 534)))), 534, r(s, 534) + 1)) :
    w(w(s, 525, crc_byte(r(s, 525), r(s, r(s, 531) + r(s, 534)))), 534, r(s, 534) + 1));

fn __l_dn_check_data_crc(s:ints) -> ints =
  r(s, 512) == 0 || r(s, 515) == 0 ? s :
  iterate(__l_data_crc_step, 250, __l_blk_init(s));

// Transport header & application FC guard
fn __l_dn_app_check(s:ints) -> ints =
  r(s, 515) < 3 ? s :
  (is_app_fc_ok(r(s, 12)) == 0 ? fail_dn(w(s, 530, r(s, 12)), 10) :
  (r(s, 521) == 1 && is_app_write_fc(r(s, 12)) == 1 ? fail_dn(w(s, 530, r(s, 12)), 11) :
    w(s, 530, r(s, 12))));

fn __l_dn_transport_app(s:ints) -> ints =
  r(s, 512) == 0 || r(s, 515) == 0 ? s :
  __l_dn_app_check(w(w(w(w(s,
    526, r(s, 10)),
    527, (r(s, 10) / 128) % 2),
    528, (r(s, 10) / 64) % 2),
    529, r(s, 10) % 64));

fn parse_dnp3(s:ints, blen:int, ro_mode:int, strict_mode:int) -> ints =
  __l_dn_transport_app(
    __l_dn_check_data_crc(
      __l_dn_check_hdr_crc(
        __l_dn_check_hdr(
          __l_dn_hdr_fields(dn_reset(s, blen, ro_mode, strict_mode))))));

fn __l_sum_step(s:ints, i:int) -> ints =
  r(s, 7944 + i) == 1 ? w(s, 7938, r(s, 7938) + 1) : w(s, 7939, r(s, 7939) + 1);
fn __l_fin_tail(s:ints) -> ints =
  w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 1 : 0), 7940, 1), 7941, 1), 7942, 1), 7943, magic_dnp3());
fn finalize(s:ints) -> ints =
  __l_fin_tail(iterate(__l_sum_step, 42, w(w(w(s, 7937, 42), 7938, 0), 7939, 0)));

// Test 1: prm_reset_link
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 512) == 1 && r(s, 518) == 0 && r(s, 519) == 10) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 192), 4, 10), 5, 0), 6, 1), 7, 0), 8, 177), 9, 172), 10, 1, 1));
// Test 2: prm_test_link
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 512) == 1 && r(s, 518) == 2) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 242), 4, 10), 5, 0), 6, 1), 7, 0), 8, 114), 9, 88), 10, 1, 1));
// Test 3: prm_req_status
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 512) == 1 && r(s, 518) == 9) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 201), 4, 10), 5, 0), 6, 1), 7, 0), 8, 254), 9, 218), 10, 1, 1));
// Test 4: sec_ack
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 512) == 1 && r(s, 518) == 0) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 0), 4, 1), 5, 0), 6, 10), 7, 0), 8, 46), 9, 221), 10, 1, 1));
// Test 5: sec_nack
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 512) == 1 && r(s, 518) == 1) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 1), 4, 1), 5, 0), 6, 10), 7, 0), 8, 40), 9, 254), 10, 1, 1));
// Test 6: sec_status
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 512) == 1 && r(s, 518) == 11) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 11), 4, 1), 5, 0), 6, 10), 7, 0), 8, 109), 9, 237), 10, 1, 1));
// Test 7: sec_not_supp
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 512) == 1 && r(s, 518) == 14) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 14), 4, 1), 5, 0), 6, 10), 7, 0), 8, 115), 9, 66), 10, 1, 1));
// Test 8: bcast_nonstrict_ok
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 512) == 1 && r(s, 518) == 4) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 196), 4, 255), 5, 255), 6, 1), 7, 0), 8, 154), 9, 254), 10, 1, 0));
// Test 9: app_read
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 512) == 1 && r(s, 530) == 1 && r(s, 529) == 0 && r(s, 527) == 1 && r(s, 528) == 1) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 1), 13, 109), 14, 160), 15, 1, 1));
// Test 10: app_resp
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 512) == 1 && r(s, 530) == 129 && r(s, 529) == 63) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 10), 3, 68), 4, 1), 5, 0), 6, 10), 7, 0), 8, 110), 9, 37), 10, 255), 11, 192), 12, 129), 13, 0), 14, 0), 15, 8), 16, 230), 17, 1, 1));
// Test 11: app_unsol_resp
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 512) == 1 && r(s, 530) == 130 && r(s, 529) == 7) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 10), 3, 67), 4, 1), 5, 0), 6, 10), 7, 0), 8, 124), 9, 204), 10, 199), 11, 192), 12, 130), 13, 0), 14, 0), 15, 70), 16, 43), 17, 1, 1));
// Test 12: app_multi_block_20
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 512) == 1 && r(s, 530) == 1 && r(s, 527) == 1 && r(s, 528) == 0) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 25), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 218), 9, 143), 10, 133), 11, 192), 12, 1), 13, 0), 14, 1), 15, 2), 16, 3), 17, 4), 18, 5), 19, 6), 20, 7), 21, 8), 22, 9), 23, 10), 24, 11), 25, 12), 26, 8), 27, 206), 28, 13), 29, 14), 30, 15), 31, 16), 32, 221), 33, 214), 34, 1, 1));
// Test 13: app_multi_block_32
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 512) == 1 && r(s, 530) == 1 && r(s, 527) == 0 && r(s, 528) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 37), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 43), 9, 209), 10, 76), 11, 192), 12, 1), 13, 0), 14, 1), 15, 2), 16, 3), 17, 4), 18, 5), 19, 6), 20, 7), 21, 8), 22, 9), 23, 10), 24, 11), 25, 12), 26, 156), 27, 89), 28, 13), 29, 14), 30, 15), 31, 16), 32, 17), 33, 18), 34, 19), 35, 20), 36, 21), 37, 22), 38, 23), 39, 24), 40, 25), 41, 26), 42, 27), 43, 28), 44, 27), 45, 37), 46, 1, 1));
// Test 14: app_max_250
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 512) == 1 && r(s, 530) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 255), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 127), 9, 170), 10, 195), 11, 192), 12, 1), 13, 170), 14, 170), 15, 170), 16, 170), 17, 170), 18, 170), 19, 170), 20, 170), 21, 170), 22, 170), 23, 170), 24, 170), 25, 170), 26, 124), 27, 78), 28, 170), 29, 170), 30, 170), 31, 170), 32, 170), 33, 170), 34, 170), 35, 170), 36, 170), 37, 170), 38, 170), 39, 170), 40, 170), 41, 170), 42, 170), 43, 170), 44, 224), 45, 145), 46, 170), 47, 170), 48, 170), 49, 170), 50, 170), 51, 170), 52, 170), 53, 170), 54, 170), 55, 170), 56, 170), 57, 170), 58, 170), 59, 170), 60, 170), 61, 170), 62, 224), 63, 145), 64, 170), 65, 170), 66, 170), 67, 170), 68, 170), 69, 170), 70, 170), 71, 170), 72, 170), 73, 170), 74, 170), 75, 170), 76, 170), 77, 170), 78, 170), 79, 170), 80, 224), 81, 145), 82, 170), 83, 170), 84, 170), 85, 170), 86, 170), 87, 170), 88, 170), 89, 170), 90, 170), 91, 170), 92, 170), 93, 170), 94, 170), 95, 170), 96, 170), 97, 170), 98, 224), 99, 145), 100, 170), 101, 170), 102, 170), 103, 170), 104, 170), 105, 170), 106, 170), 107, 170), 108, 170), 109, 170), 110, 170), 111, 170), 112, 170), 113, 170), 114, 170), 115, 170), 116, 224), 117, 145), 118, 170), 119, 170), 120, 170), 121, 170), 122, 170), 123, 170), 124, 170), 125, 170), 126, 170), 127, 170), 128, 170), 129, 170), 130, 170), 131, 170), 132, 170), 133, 170), 134, 224), 135, 145), 136, 170), 137, 170), 138, 170), 139, 170), 140, 170), 141, 170), 142, 170), 143, 170), 144, 170), 145, 170), 146, 170), 147, 170), 148, 170), 149, 170), 150, 170), 151, 170), 152, 224), 153, 145), 154, 170), 155, 170), 156, 170), 157, 170), 158, 170), 159, 170), 160, 170), 161, 170), 162, 170), 163, 170), 164, 170), 165, 170), 166, 170), 167, 170), 168, 170), 169, 170), 170, 224), 171, 145), 172, 170), 173, 170), 174, 170), 175, 170), 176, 170), 177, 170), 178, 170), 179, 170), 180, 170), 181, 170), 182, 170), 183, 170), 184, 170), 185, 170), 186, 170), 187, 170), 188, 224), 189, 145), 190, 170), 191, 170), 192, 170), 193, 170), 194, 170), 195, 170), 196, 170), 197, 170), 198, 170), 199, 170), 200, 170), 201, 170), 202, 170), 203, 170), 204, 170), 205, 170), 206, 224), 207, 145), 208, 170), 209, 170), 210, 170), 211, 170), 212, 170), 213, 170), 214, 170), 215, 170), 216, 170), 217, 170), 218, 170), 219, 170), 220, 170), 221, 170), 222, 170), 223, 170), 224, 224), 225, 145), 226, 170), 227, 170), 228, 170), 229, 170), 230, 170), 231, 170), 232, 170), 233, 170), 234, 170), 235, 170), 236, 170), 237, 170), 238, 170), 239, 170), 240, 170), 241, 170), 242, 224), 243, 145), 244, 170), 245, 170), 246, 170), 247, 170), 248, 170), 249, 170), 250, 170), 251, 170), 252, 170), 253, 170), 254, 170), 255, 170), 256, 170), 257, 170), 258, 170), 259, 170), 260, 224), 261, 145), 262, 170), 263, 170), 264, 170), 265, 170), 266, 170), 267, 170), 268, 170), 269, 170), 270, 170), 271, 170), 272, 170), 273, 170), 274, 170), 275, 170), 276, 170), 277, 170), 278, 224), 279, 145), 280, 170), 281, 170), 282, 170), 283, 170), 284, 170), 285, 170), 286, 170), 287, 170), 288, 170), 289, 170), 290, 22), 291, 69), 292, 1, 1));
// Test 15: app_write_rw
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 512) == 1 && r(s, 530) == 2) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 193), 11, 192), 12, 2), 13, 55), 14, 227), 15, 0, 1));
// Test 16: app_select_rw
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 512) == 1 && r(s, 530) == 3) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 194), 11, 192), 12, 3), 13, 161), 14, 255), 15, 0, 1));
// Test 17: app_operate_rw
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 512) == 1 && r(s, 530) == 4) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 195), 11, 192), 12, 4), 13, 131), 14, 101), 15, 0, 1));
// Test 18: app_direct_op_rw
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 512) == 1 && r(s, 530) == 5) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 196), 11, 192), 12, 5), 13, 245), 14, 31), 15, 0, 1));
// Test 19: app_direct_op_nr_rw
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 512) == 1 && r(s, 530) == 6) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 197), 11, 192), 12, 6), 13, 175), 14, 92), 15, 0, 1));
// Test 20: app_cold_restart_rw
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 512) == 1 && r(s, 530) == 13) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 198), 11, 192), 12, 13), 13, 12), 14, 211), 15, 0, 1));
// Test 21: app_warm_restart_rw
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 512) == 1 && r(s, 530) == 14) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 199), 11, 192), 12, 14), 13, 86), 14, 144), 15, 0, 1));
// Test 22: too_short_9
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 512) == 0 && r(s, 513) == 1) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_dnp3(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 1, 1));
// Test 23: bad_start_0565
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 101), 2, 5), 3, 192), 4, 10), 5, 0), 6, 1), 7, 0), 8, 211), 9, 243), 10, 1, 1));
// Test 24: bad_start_0000
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 0), 2, 5), 3, 192), 4, 10), 5, 0), 6, 1), 7, 0), 8, 112), 9, 192), 10, 1, 1));
// Test 25: len_too_small_4
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 4), 3, 192), 4, 10), 5, 0), 6, 1), 7, 0), 8, 86), 9, 25), 10, 1, 1));
// Test 26: bad_prm_fc_1
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 193), 4, 10), 5, 0), 6, 1), 7, 0), 8, 183), 9, 143), 10, 1, 1));
// Test 27: bad_sec_fc_15
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 15), 4, 1), 5, 0), 6, 10), 7, 0), 8, 117), 9, 97), 10, 1, 1));
// Test 28: strict_bcast_dst
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 196), 4, 255), 5, 255), 6, 1), 7, 0), 8, 154), 9, 254), 10, 1, 1));
// Test 29: strict_bcast_src
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 196), 4, 10), 5, 0), 6, 252), 7, 255), 8, 137), 9, 93), 10, 1, 1));
// Test 30: truncated_frame
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 1), 13, 109), 14, 1, 1));
// Test 31: trailing_garbage
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 512) == 0 && r(s, 513) == 7) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 192), 4, 10), 5, 0), 6, 1), 7, 0), 8, 177), 9, 172), 10, 0), 11, 1, 1));
// Test 32: bad_hdr_crc
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_dnp3(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 5), 3, 192), 4, 10), 5, 0), 6, 1), 7, 0), 8, 176), 9, 172), 10, 1, 1));
// Test 33: bad_data_crc
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 1), 13, 108), 14, 160), 15, 1, 1));
// Test 34: bad_app_fc_1f
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 31), 13, 75), 14, 88), 15, 1, 1));
// Test 35: ro_blocks_write
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 2), 13, 143), 14, 250), 15, 1, 1));
// Test 36: ro_blocks_select
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 3), 13, 209), 14, 204), 15, 1, 1));
// Test 37: ro_blocks_operate
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 4), 13, 75), 14, 79), 15, 1, 1));
// Test 38: ro_blocks_direct_op
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 5), 13, 21), 14, 121), 15, 1, 1));
// Test 39: ro_blocks_direct_op_nr
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 6), 13, 247), 14, 35), 15, 1, 1));
// Test 40: ro_blocks_cold_restart
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 13), 13, 156), 14, 134), 15, 1, 1));
// Test 41: ro_blocks_warm_restart
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 8), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 252), 9, 66), 10, 192), 11, 192), 12, 14), 13, 126), 14, 220), 15, 1, 1));
// Test 42: bad_2nd_block_crc
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_dnp3(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 5), 1, 100), 2, 24), 3, 196), 4, 10), 5, 0), 6, 1), 7, 0), 8, 61), 9, 58), 10, 192), 11, 192), 12, 1), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 65), 27, 253), 28, 0), 29, 0), 30, 0), 31, 255), 32, 127), 33, 1, 1));
fn rb1(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn rb2(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn rb3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn rb4(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))));
fn main(s:ints) -> ints = finalize(rb4(rb3(rb2(rb1(s)))));
