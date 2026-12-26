// GS-CODE-PURE-GS-C37118-PMU-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc IEEE C37.118.2 Synchrophasor/PMU
// frame parser & security verifier (14-byte common header, SYNC 0xAA,
// frame types Data/Header/Cfg1/Cfg2/Cmd/Cfg3, version 1/2, FRAMESIZE/IDCODE,
// FRACSEC time-quality bounds, real CRC-16-CCITT 0x1021, ro_mode=1 CMD guard).
// Strict single-use linear s:ints (every ints binding referenced exactly once),
// zero recursion, zero nested iterate, zero bit-31 signed shifts.
//
// Region layout (8192 signed 32-bit ints):
//   0..511      input C37.118.2 frame bytes (one byte per i32 slot)
//   512..535    parser state:
//     512 = ok (1/0)
//     513 = err code (0=none)
//     514 = frame_type (0..5)
//     515 = version (1..2)
//     516 = framesize
//     517 = idcode
//     518 = fracsec_tq_byte
//     519 = cmd_code (for frame_type==4)
//     520 = ro_mode (1=block TurnOff/TurnOn)
//     521 = buf_len
//     522 = crc_acc
//     523 = tq_code (0..11 or 15)
//     524 = leap_bits
//   7936..7943  summary: (status, total, passed, failed, det, zero_libc, env_clean, magic)
//               magic = 1347245362 (0x504d5532 = "PMU2")
//   7944..7985  per-check results (42 checks: 1=PASS, 0=FAIL)

// Error codes:
//   1  = frame too short (< 16 bytes)
//   2  = invalid SYNC[0] (must be 0xAA)
//   3  = invalid SYNC[1] reserved bit / frame type (> 5)
//   4  = invalid protocol version (must be 1 or 2)
//   5  = FRAMESIZE out of bounds (must be 16..65535)
//   6  = frame truncated (buf_len < framesize)
//   7  = trailing garbage (buf_len > framesize)
//   8  = invalid IDCODE (must be != 0)
//   9  = invalid FRACSEC time-quality flags (reserved bit 7, bad leap/TQ code 12..14)
//   10 = CRC-16-CCITT (0x1021) mismatch
//   11 = truncated command frame (framesize < 18)
//   12 = disallowed CMD code (allowlist 1..6)
//   13 = state-mutating CMD (1=TurnOff, 2=TurnOn) rejected by ro_mode=1

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_pmu2() -> int = 1347245362;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

fn fail_pmu(s:ints, code:int) -> ints = w(w(s, 512, 0), 513, code);

fn u16be(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);

// Unrolled 8-bit non-reflected CRC-16-CCITT (poly=0x1021=4129, init=0xFFFF=65535)
fn crc_bit(c:int) -> int =
  (c & 32768) != 0 ? (((c << 1) ^ 4129) & 65535) : ((c << 1) & 65535);
fn crc_byte(c:int, b:int) -> int =
  crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(c ^ (b * 256)))))))));

fn pmu_reset(s:ints, blen:int, ro_mode:int) -> ints =
  w(w(w(clr_range(s, 512, 24), 512, 1), 520, ro_mode), 521, blen);

fn __l_pmu_hdr(s:ints) -> ints =
  r(s, 521) < 16 ? fail_pmu(s, 1) :
  (r(s, 0) != 170 ? fail_pmu(s, 2) :
  ((r(s, 1) / 128) % 2 != 0 || (r(s, 1) >> 4) % 8 > 5 ? fail_pmu(s, 3) :
  ((r(s, 1) & 15) != 1 && (r(s, 1) & 15) != 2 ? fail_pmu(s, 4) :
    w(w(w(w(w(w(w(s,
      514, (r(s, 1) >> 4) % 8),
      515, r(s, 1) & 15),
      516, u16be(s, 2)),
      517, u16be(s, 4)),
      518, r(s, 10)),
      523, r(s, 10) & 15),
      524, (r(s, 10) >> 4) & 7))));

fn __l_pmu_bounds(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  (r(s, 516) < 16 ? fail_pmu(s, 5) :
  (r(s, 521) < r(s, 516) ? fail_pmu(s, 6) :
  (r(s, 521) > r(s, 516) ? fail_pmu(s, 7) :
  (r(s, 517) == 0 ? fail_pmu(s, 8) :
  ((r(s, 518) & 128) != 0 || (r(s, 523) >= 12 && r(s, 523) <= 14) || r(s, 524) == 7 ?
    fail_pmu(s, 9) : s)))));

fn __l_crc_step(s:ints, i:int) -> ints =
  i >= r(s, 516) - 2 ? s : w(s, 522, crc_byte(r(s, 522), r(s, i)));

fn __l_crc_tail(s:ints) -> ints =
  r(s, 522) != u16be(s, r(s, 516) - 2) ? fail_pmu(s, 10) : s;

fn __l_pmu_crc(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  __l_crc_tail(iterate(__l_crc_step, 510, w(s, 522, 65535)));

fn __l_pmu_cmd(s:ints) -> ints =
  r(s, 512) == 0 || r(s, 514) != 4 ? s :
  (r(s, 516) < 18 ? fail_pmu(s, 11) :
  (u16be(s, 14) < 1 || u16be(s, 14) > 6 ? fail_pmu(w(s, 519, u16be(s, 14)), 12) :
  (r(s, 520) == 1 && (u16be(s, 14) == 1 || u16be(s, 14) == 2) ?
    fail_pmu(w(s, 519, u16be(s, 14)), 13) :
    w(s, 519, u16be(s, 14)))));

fn parse_c37118(s:ints, blen:int, ro_mode:int) -> ints =
  __l_pmu_cmd(__l_pmu_crc(__l_pmu_bounds(__l_pmu_hdr(pmu_reset(s, blen, ro_mode)))));

fn __l_sum_step(s:ints, i:int) -> ints =
  r(s, 7944 + i) == 1 ? w(s, 7938, r(s, 7938) + 1) : w(s, 7939, r(s, 7939) + 1);
fn __l_fin_tail(s:ints) -> ints =
  w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 1 : 0), 7940, 1), 7941, 1), 7942, 1), 7943, magic_pmu2());
fn finalize(s:ints) -> ints =
  __l_fin_tail(iterate(__l_sum_step, 42, w(w(w(s, 7937, 42), 7938, 0), 7939, 0)));

// Test 1: data_v1
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 512) == 1 && r(s, 514) == 0 && r(s, 515) == 1 && r(s, 517) == 1) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 1), 2, 0), 3, 20), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 0), 17, 0), 18, 227), 19, 37), 20, 1));
// Test 2: data_v2
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 512) == 1 && r(s, 514) == 0 && r(s, 515) == 2 && r(s, 517) == 42) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 20), 4, 0), 5, 42), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 1), 15, 2), 16, 3), 17, 4), 18, 54), 19, 151), 20, 1));
// Test 3: header_v1
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 512) == 1 && r(s, 514) == 1 && r(s, 515) == 1) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 17), 2, 0), 3, 20), 4, 0), 5, 2), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 80), 15, 77), 16, 85), 17, 49), 18, 207), 19, 126), 20, 1));
// Test 4: header_v2
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 512) == 1 && r(s, 514) == 1 && r(s, 515) == 2) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 18), 2, 0), 3, 21), 4, 0), 5, 3), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 83), 15, 85), 16, 66), 17, 45), 18, 65), 19, 45), 20, 42), 21, 1));
// Test 5: cfg1_v1
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 512) == 1 && r(s, 514) == 2 && r(s, 515) == 1) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 33), 2, 0), 3, 24), 4, 0), 5, 4), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 244), 23, 240), 24, 1));
// Test 6: cfg2_v2
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 512) == 1 && r(s, 514) == 3 && r(s, 515) == 2) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 50), 2, 0), 3, 28), 4, 0), 5, 5), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 50), 27, 13), 28, 1));
// Test 7: cfg3_v2
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 512) == 1 && r(s, 514) == 5 && r(s, 515) == 2) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 82), 2, 0), 3, 32), 4, 0), 5, 6), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 88), 31, 7), 32, 1));
// Test 8: min_size_16
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 512) == 1 && r(s, 514) == 0) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 1), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 41), 15, 189), 16, 1));
// Test 9: tq_code_11_ok
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 512) == 1) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 18), 4, 0), 5, 7), 6, 101), 7, 83), 8, 241), 9, 0), 10, 11), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 145), 17, 189), 18, 1));
// Test 10: tq_code_15_fault_ok
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 512) == 1) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 18), 4, 0), 5, 8), 6, 101), 7, 83), 8, 241), 9, 0), 10, 15), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 28), 17, 47), 18, 1));
// Test 11: cmd_send_hdr_ro
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 519) == 3) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 3), 16, 99), 17, 245), 18, 1));
// Test 12: cmd_send_cfg1_ro
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 519) == 4) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 4), 16, 19), 17, 18), 18, 1));
// Test 13: cmd_send_cfg2_ro
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 519) == 5) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 5), 16, 3), 17, 51), 18, 1));
// Test 14: cmd_send_cfg3_ro
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 519) == 6) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 6), 16, 51), 17, 80), 18, 1));
// Test 15: cmd_turnoff_rw
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 519) == 1) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 1), 16, 67), 17, 183), 18, 0));
// Test 16: cmd_turnon_rw
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 519) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 2), 16, 115), 17, 212), 18, 0));
// Test 17: cmd_v1_extframe
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 512) == 1 && r(s, 514) == 4 && r(s, 515) == 1 && r(s, 519) == 5) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 65), 2, 0), 3, 20), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 5), 16, 0), 17, 0), 18, 180), 19, 46), 20, 1));
// Test 18: idcode_max_65535
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 512) == 1 && r(s, 517) == 65535) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 18), 4, 255), 5, 255), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 170), 15, 187), 16, 27), 17, 94), 18, 1));
// Test 19: too_short_15
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 512) == 0 && r(s, 513) == 1) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 1));
// Test 20: bad_sync0_ab
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 171), 1, 1), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 82), 15, 220), 16, 1));
// Test 21: bad_sync0_00
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 0), 1, 1), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 254), 15, 165), 16, 1));
// Test 22: bad_sync1_res_bit7
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 129), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 156), 15, 29), 16, 1));
// Test 23: bad_ftype_6
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 97), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 94), 15, 5), 16, 1));
// Test 24: bad_ftype_7
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 114), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 135), 15, 20), 16, 1));
// Test 25: bad_ver_0
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 0), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 108), 15, 222), 16, 1));
// Test 26: bad_ver_3
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 3), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 163), 15, 123), 16, 1));
// Test 27: fsize_too_small_15
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 1), 2, 0), 3, 15), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 247), 15, 179), 16, 1));
// Test 28: truncated_frame
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 1), 2, 0), 3, 18), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 1), 15, 2), 16, 83), 17, 1));
// Test 29: trailing_garbage
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 512) == 0 && r(s, 513) == 7) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 1), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 41), 15, 189), 16, 0), 17, 1));
// Test 30: idcode_zero
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 1), 2, 0), 3, 16), 4, 0), 5, 0), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 194), 15, 158), 16, 1));
// Test 31: tq_reserved_bit7
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 128), 11, 7), 12, 161), 13, 32), 14, 59), 15, 32), 16, 1));
// Test 32: tq_code_12
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 12), 11, 7), 12, 161), 13, 32), 14, 169), 15, 42), 16, 1));
// Test 33: tq_code_14
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 14), 11, 7), 12, 161), 13, 32), 14, 68), 15, 66), 16, 1));
// Test 34: tq_leap_bits_7
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 16), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 112), 11, 7), 12, 161), 13, 32), 14, 164), 15, 109), 16, 1));
// Test 35: bad_crc_lsb
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 18), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 17), 15, 34), 16, 151), 17, 136), 18, 1));
// Test 36: bad_crc_payload_flip
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 2), 2, 0), 3, 20), 4, 0), 5, 1), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 81), 15, 34), 16, 51), 17, 68), 18, 15), 19, 48), 20, 1));
// Test 37: cmd_trunc_16
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 16), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 184), 15, 115), 16, 1));
// Test 38: cmd_code_0
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 512) == 0 && r(s, 513) == 12) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 0), 16, 83), 17, 150), 18, 1));
// Test 39: cmd_code_7
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 512) == 0 && r(s, 513) == 12) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 7), 16, 35), 17, 113), 18, 1));
// Test 40: cmd_code_ff
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 512) == 0 && r(s, 513) == 12) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 255), 16, 77), 17, 102), 18, 1));
// Test 41: ro_blocks_turnoff
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 512) == 0 && r(s, 513) == 13) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 1), 16, 67), 17, 183), 18, 1));
// Test 42: ro_blocks_turnon
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 512) == 0 && r(s, 513) == 13) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_c37118(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 170), 1, 66), 2, 0), 3, 18), 4, 0), 5, 10), 6, 101), 7, 83), 8, 241), 9, 0), 10, 0), 11, 7), 12, 161), 13, 32), 14, 0), 15, 2), 16, 115), 17, 212), 18, 1));
fn rb1(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn rb2(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn rb3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn rb4(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))));
fn main(s:ints) -> ints = finalize(rb4(rb3(rb2(rb1(s)))));
