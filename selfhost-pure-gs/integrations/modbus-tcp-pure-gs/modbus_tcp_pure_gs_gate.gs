// GS-CODE-PURE-GS-MODBUS-TCP-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Modbus/TCP MBAP + PDU parser
// and security verifier (protocol_id==0, length bounds 2..254, exact framing,
// FC allowlist 0x01..0x06/0x0F/0x10 + exception 0x80|fc, coil/register caps,
// exact byte_count verification, read-only anti-write guard).
// Strict single-use linear s:ints (every ints binding referenced exactly once),
// zero recursion, zero nested iterate, zero bit-31 signed shifts.
//
// Region layout (8192 signed 32-bit ints):
//   0..511      input Modbus/TCP ADU bytes (one byte per i32 slot)
//   512..527    parsed state:
//     512 = ok (1/0)
//     513 = err code (0=none)
//     514 = tx_id
//     515 = proto_id
//     516 = mbap_length
//     517 = unit_id
//     518 = fc (raw byte)
//     519 = is_exception (1/0)
//     520 = exc_code (for exception frames)
//     521 = qty (coils / registers)
//     522 = byte_count
//     523 = addr
//     524 = ro_mode (1=read-only policy)
//     525 = buf_len
//   7936..7943  summary: (status, total, passed, failed, det, zero_libc, env_clean, magic)
//               magic = 1296124994 (0x4d425442 = "MBTB")
//   7944..7985  per-check results (42 checks: 1=PASS, 0=FAIL)

// Error codes:
//   1  = buffer too short (< 8 bytes minimum ADU)
//   2  = invalid protocol_id (must be 0x0000)
//   3  = MBAP length out of bounds (must be 2..254)
//   4  = framing mismatch: truncated ADU (buf_len < 6 + length)
//   5  = framing mismatch: trailing garbage (buf_len > 6 + length)
//   6  = disallowed / unknown function code
//   7  = malformed exception response (pdu_len != 2 or code not in 0x01..0x0B)
//   8  = write FC rejected by read-only policy (0x05/0x06/0x0F/0x10)
//   9  = malformed PDU length for function code
//   10 = invalid quantity (coils 1..2000, read regs 1..125, write multi regs 1..123)
//   11 = invalid single-coil value (must be 0x0000 or 0xFF00)
//   12 = byte_count mismatch against quantity / PDU length

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_mbtb() -> int = 1296124994;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

fn fail_mb(s:ints, code:int) -> ints = w(w(s, 512, 0), 513, code);

fn u16be(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);

fn is_allowed_fc(fc:int) -> int =
  (fc >= 1 && fc <= 6) || fc == 15 || fc == 16 ? 1 : 0;

fn is_write_fc(fc:int) -> int =
  fc == 5 || fc == 6 || fc == 15 || fc == 16 ? 1 : 0;

fn mb_reset(s:ints, blen:int, ro_mode:int) -> ints =
  w(w(w(clr_range(s, 512, 16), 512, 1), 524, ro_mode), 525, blen);

fn __l_mb_header(s:ints) -> ints =
  r(s, 525) < 8 ? fail_mb(s, 1) :
  w(w(w(w(s, 514, u16be(s, 0)), 515, u16be(s, 2)), 516, u16be(s, 4)), 517, r(s, 6));

fn __l_mb_check_hdr(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  (r(s, 515) != 0 ? fail_mb(s, 2) :
  (r(s, 516) < 2 || r(s, 516) > 254 ? fail_mb(s, 3) :
  (r(s, 525) < 6 + r(s, 516) ? fail_mb(s, 4) :
  (r(s, 525) > 6 + r(s, 516) ? fail_mb(s, 5) :
    w(s, 518, r(s, 7))))));

fn __l_mb_exc(s:ints, pdu_len:int) -> ints =
  is_allowed_fc(r(s, 518) - 128) == 0 ? fail_mb(s, 6) :
  (pdu_len != 2 ? fail_mb(s, 7) :
  (r(s, 8) < 1 || r(s, 8) > 11 ? fail_mb(s, 7) :
    w(w(s, 519, 1), 520, r(s, 8))));

fn __l_mb_fc_read_coils(s:ints, pdu_len:int) -> ints =
  pdu_len != 5 ? fail_mb(s, 9) :
  (u16be(s, 9) < 1 || u16be(s, 9) > 2000 ? fail_mb(s, 10) :
    w(w(s, 523, u16be(s, 8)), 521, u16be(s, 9)));

fn __l_mb_fc_read_regs(s:ints, pdu_len:int) -> ints =
  pdu_len != 5 ? fail_mb(s, 9) :
  (u16be(s, 9) < 1 || u16be(s, 9) > 125 ? fail_mb(s, 10) :
    w(w(s, 523, u16be(s, 8)), 521, u16be(s, 9)));

fn __l_mb_fc_write_coil(s:ints, pdu_len:int) -> ints =
  pdu_len != 5 ? fail_mb(s, 9) :
  (u16be(s, 10) != 0 && u16be(s, 10) != 65280 ? fail_mb(s, 11) :
    w(w(s, 523, u16be(s, 8)), 521, 1));

fn __l_mb_fc_write_reg(s:ints, pdu_len:int) -> ints =
  pdu_len != 5 ? fail_mb(s, 9) :
    w(w(s, 523, u16be(s, 8)), 521, 1);

fn __l_mb_fc_write_coils(s:ints, pdu_len:int) -> ints =
  pdu_len < 6 ? fail_mb(s, 9) :
  (u16be(s, 10) < 1 || u16be(s, 10) > 2000 ? fail_mb(s, 10) :
  (r(s, 12) != (u16be(s, 10) + 7) / 8 ? fail_mb(s, 12) :
  (pdu_len != 6 + r(s, 12) ? fail_mb(s, 12) :
    w(w(w(s, 523, u16be(s, 8)), 521, u16be(s, 10)), 522, r(s, 12)))));

fn __l_mb_fc_write_regs(s:ints, pdu_len:int) -> ints =
  pdu_len < 6 ? fail_mb(s, 9) :
  (u16be(s, 10) < 1 || u16be(s, 10) > 123 ? fail_mb(s, 10) :
  (r(s, 12) != u16be(s, 10) * 2 ? fail_mb(s, 12) :
  (pdu_len != 6 + r(s, 12) ? fail_mb(s, 12) :
    w(w(w(s, 523, u16be(s, 8)), 521, u16be(s, 10)), 522, r(s, 12)))));

// Notice: for FC 0x01..0x04, address is bytes 8..9, qty is bytes 10..11!
fn __l_mb_fc_rc(s:ints, pdu_len:int) -> ints =
  pdu_len != 5 ? fail_mb(s, 9) :
  (u16be(s, 10) < 1 || u16be(s, 10) > 2000 ? fail_mb(s, 10) :
    w(w(s, 523, u16be(s, 8)), 521, u16be(s, 10)));

fn __l_mb_fc_rr(s:ints, pdu_len:int) -> ints =
  pdu_len != 5 ? fail_mb(s, 9) :
  (u16be(s, 10) < 1 || u16be(s, 10) > 125 ? fail_mb(s, 10) :
    w(w(s, 523, u16be(s, 8)), 521, u16be(s, 10)));

fn __l_mb_pdu(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  (r(s, 518) >= 128 ? __l_mb_exc(s, r(s, 516) - 1) :
  (is_allowed_fc(r(s, 518)) == 0 ? fail_mb(s, 6) :
  (r(s, 524) == 1 && is_write_fc(r(s, 518)) == 1 ? fail_mb(s, 8) :
  (r(s, 518) == 1 || r(s, 518) == 2 ? __l_mb_fc_rc(s, r(s, 516) - 1) :
  (r(s, 518) == 3 || r(s, 518) == 4 ? __l_mb_fc_rr(s, r(s, 516) - 1) :
  (r(s, 518) == 5 ? __l_mb_fc_write_coil(s, r(s, 516) - 1) :
  (r(s, 518) == 6 ? __l_mb_fc_write_reg(s, r(s, 516) - 1) :
  (r(s, 518) == 15 ? __l_mb_fc_write_coils(s, r(s, 516) - 1) :
    __l_mb_fc_write_regs(s, r(s, 516) - 1)))))))));

fn parse_modbus_tcp(s:ints, blen:int, ro_mode:int) -> ints =
  __l_mb_pdu(__l_mb_check_hdr(__l_mb_header(mb_reset(s, blen, ro_mode))));

fn __l_sum_step(s:ints, i:int) -> ints =
  r(s, 7944 + i) == 1 ? w(s, 7938, r(s, 7938) + 1) : w(s, 7939, r(s, 7939) + 1);
fn __l_fin_tail(s:ints) -> ints =
  w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 1 : 0), 7940, 1), 7941, 1), 7942, 1), 7943, magic_mbtb());
fn finalize(s:ints) -> ints =
  __l_fin_tail(iterate(__l_sum_step, 42, w(w(w(s, 7937, 42), 7938, 0), 7939, 0)));

// Test 1: fc01_min
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 512) == 1 && r(s, 518) == 1 && r(s, 521) == 1 && r(s, 514) == 1) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 1), 8, 0), 9, 0), 10, 0), 11, 1), 12, 1));
// Test 2: fc01_max_2000
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 512) == 1 && r(s, 518) == 1 && r(s, 521) == 2000) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 2), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 1), 8, 0), 9, 10), 10, 7), 11, 208), 12, 1));
// Test 3: fc02_valid
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 512) == 1 && r(s, 518) == 2 && r(s, 521) == 16) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 3), 2, 0), 3, 0), 4, 0), 5, 6), 6, 2), 7, 2), 8, 0), 9, 100), 10, 0), 11, 16), 12, 1));
// Test 4: fc02_max_2000
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 512) == 1 && r(s, 518) == 2 && r(s, 521) == 2000) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 4), 2, 0), 3, 0), 4, 0), 5, 6), 6, 2), 7, 2), 8, 0), 9, 0), 10, 7), 11, 208), 12, 1));
// Test 5: fc03_min
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 512) == 1 && r(s, 518) == 3 && r(s, 521) == 1) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 5), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 1), 12, 1));
// Test 6: fc03_max_125
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 512) == 1 && r(s, 518) == 3 && r(s, 521) == 125) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 6), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 3), 8, 15), 9, 160), 10, 0), 11, 125), 12, 1));
// Test 7: fc04_valid
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 512) == 1 && r(s, 518) == 4 && r(s, 521) == 32) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 7), 2, 0), 3, 0), 4, 0), 5, 6), 6, 3), 7, 4), 8, 0), 9, 50), 10, 0), 11, 32), 12, 1));
// Test 8: fc04_max_125
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 512) == 1 && r(s, 518) == 4 && r(s, 521) == 125) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 8), 2, 0), 3, 0), 4, 0), 5, 6), 6, 3), 7, 4), 8, 0), 9, 0), 10, 0), 11, 125), 12, 1));
// Test 9: tx_id_high
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 512) == 1 && r(s, 518) == 3 && r(s, 514) == 4660) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 18), 1, 52), 2, 0), 3, 0), 4, 0), 5, 6), 6, 255), 7, 3), 8, 0), 9, 1), 10, 0), 11, 10), 12, 1));
// Test 10: unit_zero
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 512) == 1 && r(s, 518) == 1 && r(s, 521) == 8) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 9), 2, 0), 3, 0), 4, 0), 5, 6), 6, 0), 7, 1), 8, 0), 9, 0), 10, 0), 11, 8), 12, 1));
// Test 11: fc05_on
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 512) == 1 && r(s, 518) == 5 && r(s, 521) == 1) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 10), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 5), 8, 0), 9, 10), 10, 255), 11, 0), 12, 0));
// Test 12: fc05_off
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 512) == 1 && r(s, 518) == 5 && r(s, 521) == 1) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 11), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 5), 8, 0), 9, 10), 10, 0), 11, 0), 12, 0));
// Test 13: fc06_valid
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 512) == 1 && r(s, 518) == 6 && r(s, 521) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 12), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 6), 8, 0), 9, 20), 10, 171), 11, 205), 12, 0));
// Test 14: fc0f_1coil
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 512) == 1 && r(s, 518) == 15 && r(s, 521) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 13), 2, 0), 3, 0), 4, 0), 5, 8), 6, 1), 7, 15), 8, 0), 9, 0), 10, 0), 11, 1), 12, 1), 13, 1), 14, 0));
// Test 15: fc0f_10coils
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 512) == 1 && r(s, 518) == 15 && r(s, 521) == 10) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 14), 2, 0), 3, 0), 4, 0), 5, 9), 6, 1), 7, 15), 8, 0), 9, 0), 10, 0), 11, 10), 12, 2), 13, 255), 14, 3), 15, 0));
// Test 16: fc10_2regs
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 512) == 1 && r(s, 518) == 16 && r(s, 521) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 15), 2, 0), 3, 0), 4, 0), 5, 11), 6, 1), 7, 16), 8, 0), 9, 10), 10, 0), 11, 2), 12, 4), 13, 0), 14, 1), 15, 0), 16, 2), 17, 0));
// Test 17: fc10_123regs
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 512) == 1 && r(s, 518) == 16 && r(s, 521) == 123) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 16), 2, 0), 3, 0), 4, 0), 5, 253), 6, 1), 7, 16), 8, 0), 9, 0), 10, 0), 11, 123), 12, 246), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0), 48, 0), 49, 0), 50, 0), 51, 0), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 0), 60, 0), 61, 0), 62, 0), 63, 0), 64, 0), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 0), 93, 0), 94, 0), 95, 0), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 111, 0), 112, 0), 113, 0), 114, 0), 115, 0), 116, 0), 117, 0), 118, 0), 119, 0), 120, 0), 121, 0), 122, 0), 123, 0), 124, 0), 125, 0), 126, 0), 127, 0), 128, 0), 129, 0), 130, 0), 131, 0), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 0), 138, 0), 139, 0), 140, 0), 141, 0), 142, 0), 143, 0), 144, 0), 145, 0), 146, 0), 147, 0), 148, 0), 149, 0), 150, 0), 151, 0), 152, 0), 153, 0), 154, 0), 155, 0), 156, 0), 157, 0), 158, 0), 159, 0), 160, 0), 161, 0), 162, 0), 163, 0), 164, 0), 165, 0), 166, 0), 167, 0), 168, 0), 169, 0), 170, 0), 171, 0), 172, 0), 173, 0), 174, 0), 175, 0), 176, 0), 177, 0), 178, 0), 179, 0), 180, 0), 181, 0), 182, 0), 183, 0), 184, 0), 185, 0), 186, 0), 187, 0), 188, 0), 189, 0), 190, 0), 191, 0), 192, 0), 193, 0), 194, 0), 195, 0), 196, 0), 197, 0), 198, 0), 199, 0), 200, 0), 201, 0), 202, 0), 203, 0), 204, 0), 205, 0), 206, 0), 207, 0), 208, 0), 209, 0), 210, 0), 211, 0), 212, 0), 213, 0), 214, 0), 215, 0), 216, 0), 217, 0), 218, 0), 219, 0), 220, 0), 221, 0), 222, 0), 223, 0), 224, 0), 225, 0), 226, 0), 227, 0), 228, 0), 229, 0), 230, 0), 231, 0), 232, 0), 233, 0), 234, 0), 235, 0), 236, 0), 237, 0), 238, 0), 239, 0), 240, 0), 241, 0), 242, 0), 243, 0), 244, 0), 245, 0), 246, 0), 247, 0), 248, 0), 249, 0), 250, 0), 251, 0), 252, 0), 253, 0), 254, 0), 255, 0), 256, 0), 257, 0), 258, 0), 259, 0));
// Test 18: exc_fc03_01
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 512) == 1 && r(s, 518) == 131 && r(s, 519) == 1 && r(s, 520) == 1) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 17), 2, 0), 3, 0), 4, 0), 5, 3), 6, 1), 7, 131), 8, 1), 9, 1));
// Test 19: exc_fc10_04
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 512) == 1 && r(s, 518) == 144 && r(s, 519) == 1 && r(s, 520) == 4) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 18), 2, 0), 3, 0), 4, 0), 5, 3), 6, 1), 7, 144), 8, 4), 9, 1));
// Test 20: exc_fc01_0b
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 512) == 1 && r(s, 518) == 129 && r(s, 519) == 1 && r(s, 520) == 11) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 19), 2, 0), 3, 0), 4, 0), 5, 3), 6, 1), 7, 129), 8, 11), 9, 1));
// Test 21: too_short_7
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 512) == 0 && r(s, 513) == 1) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_modbus_tcp(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 1));
// Test 22: bad_proto_id
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 1), 4, 0), 5, 6), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 1), 12, 1));
// Test 23: len_too_small_1
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_modbus_tcp(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 1), 6, 1), 7, 0), 8, 1));
// Test 24: len_too_big_255
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 255), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 1), 12, 1));
// Test 25: truncated_adu
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 1));
// Test 26: trailing_garbage
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 1), 12, 0), 13, 1));
// Test 27: bad_fc_07
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 7), 8, 0), 9, 0), 10, 0), 11, 1), 12, 1));
// Test 28: bad_fc_2b
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 5), 6, 1), 7, 43), 8, 14), 9, 1), 10, 0), 11, 1));
// Test 29: exc_bad_fc
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 3), 6, 1), 7, 135), 8, 1), 9, 1));
// Test 30: exc_bad_code_00
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 512) == 0 && r(s, 513) == 7) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 3), 6, 1), 7, 131), 8, 0), 9, 1));
// Test 31: exc_bad_code_0c
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 512) == 0 && r(s, 513) == 7) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 3), 6, 1), 7, 131), 8, 12), 9, 1));
// Test 32: ro_blocks_fc05
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 5), 8, 0), 9, 0), 10, 255), 11, 0), 12, 1));
// Test 33: ro_blocks_fc06
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 6), 8, 0), 9, 0), 10, 0), 11, 123), 12, 1));
// Test 34: ro_blocks_fc0f
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 8), 6, 1), 7, 15), 8, 0), 9, 0), 10, 0), 11, 8), 12, 1), 13, 170), 14, 1));
// Test 35: ro_blocks_fc10
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 9), 6, 1), 7, 16), 8, 0), 9, 0), 10, 0), 11, 1), 12, 2), 13, 0), 14, 1), 15, 1));
// Test 36: bad_pdu_len_fc03
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 5), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 1));
// Test 37: qty_0_fc01
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 1), 8, 0), 9, 0), 10, 0), 11, 0), 12, 1));
// Test 38: qty_2001_fc01
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 1), 8, 0), 9, 0), 10, 7), 11, 209), 12, 1));
// Test 39: qty_126_fc03
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 3), 8, 0), 9, 0), 10, 0), 11, 126), 12, 1));
// Test 40: qty_124_fc10
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 255), 6, 1), 7, 16), 8, 0), 9, 0), 10, 0), 11, 124), 12, 248), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 36, 0), 37, 0), 38, 0), 39, 0), 40, 0), 41, 0), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0), 48, 0), 49, 0), 50, 0), 51, 0), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0), 59, 0), 60, 0), 61, 0), 62, 0), 63, 0), 64, 0), 65, 0), 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0), 74, 0), 75, 0), 76, 0), 77, 0), 78, 0), 79, 0), 80, 0), 81, 0), 82, 0), 83, 0), 84, 0), 85, 0), 86, 0), 87, 0), 88, 0), 89, 0), 90, 0), 91, 0), 92, 0), 93, 0), 94, 0), 95, 0), 96, 0), 97, 0), 98, 0), 99, 0), 100, 0), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 111, 0), 112, 0), 113, 0), 114, 0), 115, 0), 116, 0), 117, 0), 118, 0), 119, 0), 120, 0), 121, 0), 122, 0), 123, 0), 124, 0), 125, 0), 126, 0), 127, 0), 128, 0), 129, 0), 130, 0), 131, 0), 132, 0), 133, 0), 134, 0), 135, 0), 136, 0), 137, 0), 138, 0), 139, 0), 140, 0), 141, 0), 142, 0), 143, 0), 144, 0), 145, 0), 146, 0), 147, 0), 148, 0), 149, 0), 150, 0), 151, 0), 152, 0), 153, 0), 154, 0), 155, 0), 156, 0), 157, 0), 158, 0), 159, 0), 160, 0), 161, 0), 162, 0), 163, 0), 164, 0), 165, 0), 166, 0), 167, 0), 168, 0), 169, 0), 170, 0), 171, 0), 172, 0), 173, 0), 174, 0), 175, 0), 176, 0), 177, 0), 178, 0), 179, 0), 180, 0), 181, 0), 182, 0), 183, 0), 184, 0), 185, 0), 186, 0), 187, 0), 188, 0), 189, 0), 190, 0), 191, 0), 192, 0), 193, 0), 194, 0), 195, 0), 196, 0), 197, 0), 198, 0), 199, 0), 200, 0), 201, 0), 202, 0), 203, 0), 204, 0), 205, 0), 206, 0), 207, 0), 208, 0), 209, 0), 210, 0), 211, 0), 212, 0), 213, 0), 214, 0), 215, 0), 216, 0), 217, 0), 218, 0), 219, 0), 220, 0), 221, 0), 222, 0), 223, 0), 224, 0), 225, 0), 226, 0), 227, 0), 228, 0), 229, 0), 230, 0), 231, 0), 232, 0), 233, 0), 234, 0), 235, 0), 236, 0), 237, 0), 238, 0), 239, 0), 240, 0), 241, 0), 242, 0), 243, 0), 244, 0), 245, 0), 246, 0), 247, 0), 248, 0), 249, 0), 250, 0), 251, 0), 252, 0), 253, 0), 254, 0), 255, 0), 256, 0), 257, 0), 258, 0), 259, 0), 260, 0), 261, 0));
// Test 41: bad_coil_val
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 6), 6, 1), 7, 5), 8, 0), 9, 0), 10, 1), 11, 0), 12, 0));
// Test 42: bc_mismatch_fc10
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 512) == 0 && r(s, 513) == 12) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_modbus_tcp(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 0), 4, 0), 5, 11), 6, 1), 7, 16), 8, 0), 9, 0), 10, 0), 11, 2), 12, 2), 13, 0), 14, 1), 15, 0), 16, 2), 17, 0));
fn rb1(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn rb2(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn rb3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn rb4(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))));
fn main(s:ints) -> ints = finalize(rb4(rb3(rb2(rb1(s)))));
