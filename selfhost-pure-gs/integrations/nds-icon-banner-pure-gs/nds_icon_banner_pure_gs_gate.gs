// Nintendo DS icon.bin / NDS banner header & CRC-16-MODBUS validator (Pure-GS zero-libc ELF64)
// BL-051: strict linear s:ints, flat iterate, zero bit-31 shifts, no reserved keyword 'record'
// geo=16384,0,0,0,0,0,0,0 --region-result

fn read_le16(s: ints, off: int) -> int =
  ints_get(s, off, 0) + (ints_get(s, off + 1, 0) * 256);

fn crc_bit(c: int) -> int =
  ((c & 1) != 0) ? ((c >> 1) ^ 40961) : (c >> 1);

fn crc_byte(c0: int, b: int) -> int =
  let c1 = crc_bit(c0 ^ (b & 255)) in
  let c2 = crc_bit(c1) in
  let c3 = crc_bit(c2) in
  let c4 = crc_bit(c3) in
  let c5 = crc_bit(c4) in
  let c6 = crc_bit(c5) in
  let c7 = crc_bit(c6) in
  crc_bit(c7) & 65535;

fn zero_buf_step(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn res_step(s: ints, idx: int) -> ints =
  let z = (ints_get(s, 10 + idx, 0) == 0) ? 1 : 0 in
  ints_set(s, 15800, ints_get(s, 15800, 0) + z);

fn crc_s0(s: ints, idx: int) -> ints =
  let c = ints_get(s, 15801, 0) in
  let b = ints_get(s, 32 + idx, 0) in
  ints_set(s, 15801, crc_byte(c, b));

fn crc_s1(s: ints, idx: int) -> ints =
  let c = ints_get(s, 15802, 0) in
  let b = ints_get(s, 2112 + idx, 0) in
  ints_set(s, 15802, crc_byte(c, b));

fn crc_s2(s: ints, idx: int) -> ints =
  let c = ints_get(s, 15803, 0) in
  let b = ints_get(s, 2368 + idx, 0) in
  ints_set(s, 15803, crc_byte(c, b));

fn crc_s3(s: ints, idx: int) -> ints =
  let c = ints_get(s, 15804, 0) in
  let b = ints_get(s, 4672 + idx, 0) in
  ints_set(s, 15804, crc_byte(c, b));

fn validate_and_store(s0: ints, raw_len: int, tid: int, expect_ok: int) -> ints =
  let s1 = ints_set(s0, 15800, 0) in
  let s2 = iterate(res_step, 22, s1) in
  let s3 = ints_set(s2, 15801, 65535) in
  let s4 = iterate(crc_s0, 2080, s3) in
  let c0_calc = ints_get(s4, 15801, 0) in
  let s5 = ints_set(s4, 15802, c0_calc) in
  let s6 = iterate(crc_s1, 256, s5) in
  let c1_calc = ints_get(s6, 15802, 0) in
  let s7 = ints_set(s6, 15803, c1_calc) in
  let s8 = iterate(crc_s2, 256, s7) in
  let c2_calc = ints_get(s8, 15803, 0) in
  let s9 = ints_set(s8, 15804, 65535) in
  let s10 = iterate(crc_s3, 4480, s9) in
  let c3_calc = ints_get(s10, 15804, 0) in
  let ver = read_le16(s10, 0) in
  let c0_hdr = read_le16(s10, 2) in
  let c1_hdr = read_le16(s10, 4) in
  let c2_hdr = read_le16(s10, 6) in
  let c3_hdr = read_le16(s10, 8) in
  let ver_ok = (ver == 1 || ver == 2 || ver == 3 || ver == 259) ? 1 : 0 in
  let exp_sz = (ver == 1) ? 2112 : ((ver == 2) ? 2368 : ((ver == 3) ? 2624 : ((ver == 259) ? 9152 : -1))) in
  let sz_ok = (raw_len == exp_sz) ? 1 : 0 in
  let res_ok = (ints_get(s10, 15800, 0) == 22) ? 1 : 0 in
  let c0_ok = (c0_hdr == c0_calc) ? 1 : 0 in
  let c1_ok = (ver == 1 || c1_hdr == c1_calc) ? 1 : 0 in
  let c2_ok = (ver == 1 || ver == 2 || c2_hdr == c2_calc) ? 1 : 0 in
  let c3_ok = (ver != 259 || c3_hdr == c3_calc) ? 1 : 0 in
  let got = ((ver_ok + sz_ok + res_ok + c0_ok + c1_ok + c2_ok + c3_ok) == 7) ? 1 : 0 in
  let pass = (got == expect_ok) ? 1 : 0 in
  ints_set(s10, 15880 + tid, pass);

// t0: pos_v1_zero (expect=1, len=2112)
fn run_t0(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 2112, 0, 1);

// t1: pos_v1_seeded (expect=1, len=2112)
fn run_t1(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 80) in
  let s4 = ints_set(s3, 3, 149) in
  let s5 = ints_set(s4, 32, 83) in
  let s6 = ints_set(s5, 33, 84) in
  let s7 = ints_set(s6, 544, 83) in
  let s8 = ints_set(s7, 576, 115) in
  let s9 = ints_set(s8, 2110, 113) in
  let s10 = ints_set(s9, 2111, 114) in
  validate_and_store(s10, 2112, 1, 1);

// t2: pos_v2_zero (expect=1, len=2368)
fn run_t2(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  validate_and_store(s6, 2368, 2, 1);

// t3: pos_v2_seeded (expect=1, len=2368)
fn run_t3(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 207) in
  let s4 = ints_set(s3, 3, 33) in
  let s5 = ints_set(s4, 4, 246) in
  let s6 = ints_set(s5, 5, 182) in
  let s7 = ints_set(s6, 32, 117) in
  let s8 = ints_set(s7, 33, 118) in
  let s9 = ints_set(s8, 544, 117) in
  let s10 = ints_set(s9, 576, 149) in
  let s11 = ints_set(s10, 2110, 147) in
  let s12 = ints_set(s11, 2111, 148) in
  let s13 = ints_set(s12, 2112, 209) in
  let s14 = ints_set(s13, 2367, 208) in
  validate_and_store(s14, 2368, 3, 1);

// t4: pos_v3_zero (expect=1, len=2624)
fn run_t4(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  let s7 = ints_set(s6, 6, 48) in
  let s8 = ints_set(s7, 7, 18) in
  validate_and_store(s8, 2624, 4, 1);

// t5: pos_v3_seeded (expect=1, len=2624)
fn run_t5(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 80) in
  let s4 = ints_set(s3, 3, 167) in
  let s5 = ints_set(s4, 4, 196) in
  let s6 = ints_set(s5, 5, 59) in
  let s7 = ints_set(s6, 6, 163) in
  let s8 = ints_set(s7, 7, 234) in
  let s9 = ints_set(s8, 32, 151) in
  let s10 = ints_set(s9, 33, 152) in
  let s11 = ints_set(s10, 544, 151) in
  let s12 = ints_set(s11, 576, 183) in
  let s13 = ints_set(s12, 2110, 181) in
  let s14 = ints_set(s13, 2111, 182) in
  let s15 = ints_set(s14, 2112, 11) in
  let s16 = ints_set(s15, 2367, 10) in
  let s17 = ints_set(s16, 2368, 67) in
  let s18 = ints_set(s17, 2623, 66) in
  validate_and_store(s18, 2624, 5, 1);

// t6: pos_v0103_zero (expect=1, len=9152)
fn run_t6(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  let s6 = ints_set(s5, 4, 26) in
  let s7 = ints_set(s6, 5, 7) in
  let s8 = ints_set(s7, 6, 48) in
  let s9 = ints_set(s8, 7, 18) in
  let s10 = ints_set(s9, 8, 157) in
  let s11 = ints_set(s10, 9, 76) in
  validate_and_store(s11, 9152, 6, 1);

// t7: pos_v0103_seeded (expect=1, len=9152)
fn run_t7(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 60) in
  let s5 = ints_set(s4, 3, 102) in
  let s6 = ints_set(s5, 4, 83) in
  let s7 = ints_set(s6, 5, 138) in
  let s8 = ints_set(s7, 6, 3) in
  let s9 = ints_set(s8, 7, 39) in
  let s10 = ints_set(s9, 8, 60) in
  let s11 = ints_set(s10, 9, 12) in
  let s12 = ints_set(s11, 32, 219) in
  let s13 = ints_set(s12, 33, 220) in
  let s14 = ints_set(s13, 544, 219) in
  let s15 = ints_set(s14, 576, 251) in
  let s16 = ints_set(s15, 2110, 249) in
  let s17 = ints_set(s16, 2111, 250) in
  let s18 = ints_set(s17, 2112, 127) in
  let s19 = ints_set(s18, 2367, 126) in
  let s20 = ints_set(s19, 2368, 215) in
  let s21 = ints_set(s20, 2623, 214) in
  let s22 = ints_set(s21, 4672, 25) in
  let s23 = ints_set(s22, 4673, 26) in
  let s24 = ints_set(s23, 9150, 151) in
  let s25 = ints_set(s24, 9151, 152) in
  validate_and_store(s25, 9152, 7, 1);

// t8: neg_empty (expect=0, len=0)
fn run_t8(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  validate_and_store(s1, 0, 8, 0);

// t9: neg_len_1 (expect=0, len=1)
fn run_t9(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  validate_and_store(s2, 1, 9, 0);

// t10: neg_len_31 (expect=0, len=31)
fn run_t10(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 31, 10, 0);

// t11: neg_len_32 (expect=0, len=32)
fn run_t11(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 32, 11, 0);

// t12: neg_v1_minus1 (expect=0, len=2111)
fn run_t12(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 2111, 12, 0);

// t13: neg_v1_plus1 (expect=0, len=2113)
fn run_t13(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 2113, 13, 0);

// t14: neg_v2_minus1 (expect=0, len=2367)
fn run_t14(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  validate_and_store(s6, 2367, 14, 0);

// t15: neg_v2_plus1 (expect=0, len=2369)
fn run_t15(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  validate_and_store(s6, 2369, 15, 0);

// t16: neg_v3_minus1 (expect=0, len=2623)
fn run_t16(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  let s7 = ints_set(s6, 6, 48) in
  let s8 = ints_set(s7, 7, 18) in
  validate_and_store(s8, 2623, 16, 0);

// t17: neg_v3_plus1 (expect=0, len=2625)
fn run_t17(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  let s7 = ints_set(s6, 6, 48) in
  let s8 = ints_set(s7, 7, 18) in
  validate_and_store(s8, 2625, 17, 0);

// t18: neg_v0103_minus1 (expect=0, len=9151)
fn run_t18(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  let s6 = ints_set(s5, 4, 26) in
  let s7 = ints_set(s6, 5, 7) in
  let s8 = ints_set(s7, 6, 48) in
  let s9 = ints_set(s8, 7, 18) in
  let s10 = ints_set(s9, 8, 157) in
  let s11 = ints_set(s10, 9, 76) in
  validate_and_store(s11, 9151, 18, 0);

// t19: neg_v0103_plus1 (expect=0, len=9153)
fn run_t19(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  let s6 = ints_set(s5, 4, 26) in
  let s7 = ints_set(s6, 5, 7) in
  let s8 = ints_set(s7, 6, 48) in
  let s9 = ints_set(s8, 7, 18) in
  let s10 = ints_set(s9, 8, 157) in
  let s11 = ints_set(s10, 9, 76) in
  validate_and_store(s11, 9153, 19, 0);

// t20: neg_v1_with_v2_size (expect=0, len=2368)
fn run_t20(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 2368, 20, 0);

// t21: neg_v2_with_v3_size (expect=0, len=2624)
fn run_t21(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  validate_and_store(s6, 2624, 21, 0);

// t22: neg_v3_with_v0103_size (expect=0, len=9152)
fn run_t22(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  let s7 = ints_set(s6, 6, 48) in
  let s8 = ints_set(s7, 7, 18) in
  validate_and_store(s8, 9152, 22, 0);

// t23: neg_ver_0000 (expect=0, len=2112)
fn run_t23(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 2, 84) in
  let s3 = ints_set(s2, 3, 42) in
  validate_and_store(s3, 2112, 23, 0);

// t24: neg_ver_0004 (expect=0, len=2112)
fn run_t24(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 4) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 2112, 24, 0);

// t25: neg_ver_0100 (expect=0, len=2112)
fn run_t25(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 1, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  validate_and_store(s4, 2112, 25, 0);

// t26: neg_ver_0102 (expect=0, len=2112)
fn run_t26(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  validate_and_store(s5, 2112, 26, 0);

// t27: neg_ver_0104 (expect=0, len=2112)
fn run_t27(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 4) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  validate_and_store(s5, 2112, 27, 0);

// t28: neg_ver_ffff (expect=0, len=2112)
fn run_t28(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 255) in
  let s3 = ints_set(s2, 1, 255) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  validate_and_store(s5, 2112, 28, 0);

// t29: neg_res_0a_v1 (expect=0, len=2112)
fn run_t29(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 10, 1) in
  validate_and_store(s5, 2112, 29, 0);

// t30: neg_res_0f_v1 (expect=0, len=2112)
fn run_t30(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 15, 128) in
  validate_and_store(s5, 2112, 30, 0);

// t31: neg_res_10_v2 (expect=0, len=2368)
fn run_t31(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  let s7 = ints_set(s6, 16, 255) in
  validate_and_store(s7, 2368, 31, 0);

// t32: neg_res_18_v3 (expect=0, len=2624)
fn run_t32(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 84) in
  let s4 = ints_set(s3, 3, 42) in
  let s5 = ints_set(s4, 4, 26) in
  let s6 = ints_set(s5, 5, 7) in
  let s7 = ints_set(s6, 6, 48) in
  let s8 = ints_set(s7, 7, 18) in
  let s9 = ints_set(s8, 24, 66) in
  validate_and_store(s9, 2624, 32, 0);

// t33: neg_res_1f_v0103 (expect=0, len=9152)
fn run_t33(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 84) in
  let s5 = ints_set(s4, 3, 42) in
  let s6 = ints_set(s5, 4, 26) in
  let s7 = ints_set(s6, 5, 7) in
  let s8 = ints_set(s7, 6, 48) in
  let s9 = ints_set(s8, 7, 18) in
  let s10 = ints_set(s9, 8, 157) in
  let s11 = ints_set(s10, 9, 76) in
  let s12 = ints_set(s11, 31, 1) in
  validate_and_store(s12, 9152, 33, 0);

// t34: neg_crc0_v1_hdr (expect=0, len=2112)
fn run_t34(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 15) in
  let s4 = ints_set(s3, 3, 195) in
  let s5 = ints_set(s4, 32, 66) in
  let s6 = ints_set(s5, 33, 67) in
  let s7 = ints_set(s6, 544, 66) in
  let s8 = ints_set(s7, 576, 98) in
  let s9 = ints_set(s8, 2110, 96) in
  let s10 = ints_set(s9, 2111, 97) in
  validate_and_store(s10, 2112, 34, 0);

// t35: neg_crc0_v1_b0020 (expect=0, len=2112)
fn run_t35(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 14) in
  let s4 = ints_set(s3, 3, 195) in
  let s5 = ints_set(s4, 32, 67) in
  let s6 = ints_set(s5, 33, 67) in
  let s7 = ints_set(s6, 544, 66) in
  let s8 = ints_set(s7, 576, 98) in
  let s9 = ints_set(s8, 2110, 96) in
  let s10 = ints_set(s9, 2111, 97) in
  validate_and_store(s10, 2112, 35, 0);

// t36: neg_crc0_v1_b083f (expect=0, len=2112)
fn run_t36(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 1) in
  let s3 = ints_set(s2, 2, 14) in
  let s4 = ints_set(s3, 3, 195) in
  let s5 = ints_set(s4, 32, 66) in
  let s6 = ints_set(s5, 33, 67) in
  let s7 = ints_set(s6, 544, 66) in
  let s8 = ints_set(s7, 576, 98) in
  let s9 = ints_set(s8, 2110, 96) in
  let s10 = ints_set(s9, 2111, 225) in
  validate_and_store(s10, 2112, 36, 0);

// t37: neg_crc1_v2_hdr (expect=0, len=2368)
fn run_t37(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 178) in
  let s4 = ints_set(s3, 3, 133) in
  let s5 = ints_set(s4, 4, 85) in
  let s6 = ints_set(s5, 5, 22) in
  let s7 = ints_set(s6, 32, 100) in
  let s8 = ints_set(s7, 33, 101) in
  let s9 = ints_set(s8, 544, 100) in
  let s10 = ints_set(s9, 576, 132) in
  let s11 = ints_set(s10, 2110, 130) in
  let s12 = ints_set(s11, 2111, 131) in
  let s13 = ints_set(s12, 2112, 180) in
  let s14 = ints_set(s13, 2367, 179) in
  validate_and_store(s14, 2368, 37, 0);

// t38: neg_crc1_v2_b0840 (expect=0, len=2368)
fn run_t38(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 178) in
  let s4 = ints_set(s3, 3, 133) in
  let s5 = ints_set(s4, 4, 84) in
  let s6 = ints_set(s5, 5, 22) in
  let s7 = ints_set(s6, 32, 100) in
  let s8 = ints_set(s7, 33, 101) in
  let s9 = ints_set(s8, 544, 100) in
  let s10 = ints_set(s9, 576, 132) in
  let s11 = ints_set(s10, 2110, 130) in
  let s12 = ints_set(s11, 2111, 131) in
  let s13 = ints_set(s12, 2112, 181) in
  let s14 = ints_set(s13, 2367, 179) in
  validate_and_store(s14, 2368, 38, 0);

// t39: neg_crc1_v2_b093f (expect=0, len=2368)
fn run_t39(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 2) in
  let s3 = ints_set(s2, 2, 178) in
  let s4 = ints_set(s3, 3, 133) in
  let s5 = ints_set(s4, 4, 84) in
  let s6 = ints_set(s5, 5, 22) in
  let s7 = ints_set(s6, 32, 100) in
  let s8 = ints_set(s7, 33, 101) in
  let s9 = ints_set(s8, 544, 100) in
  let s10 = ints_set(s9, 576, 132) in
  let s11 = ints_set(s10, 2110, 130) in
  let s12 = ints_set(s11, 2111, 131) in
  let s13 = ints_set(s12, 2112, 180) in
  let s14 = ints_set(s13, 2367, 177) in
  validate_and_store(s14, 2368, 39, 0);

// t40: neg_crc2_v3_hdr (expect=0, len=2624)
fn run_t40(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 74) in
  let s4 = ints_set(s3, 3, 147) in
  let s5 = ints_set(s4, 4, 128) in
  let s6 = ints_set(s5, 5, 43) in
  let s7 = ints_set(s6, 6, 48) in
  let s8 = ints_set(s7, 7, 129) in
  let s9 = ints_set(s8, 32, 134) in
  let s10 = ints_set(s9, 33, 135) in
  let s11 = ints_set(s10, 544, 134) in
  let s12 = ints_set(s11, 576, 166) in
  let s13 = ints_set(s12, 2110, 164) in
  let s14 = ints_set(s13, 2111, 165) in
  let s15 = ints_set(s14, 2112, 238) in
  let s16 = ints_set(s15, 2367, 237) in
  let s17 = ints_set(s16, 2368, 30) in
  let s18 = ints_set(s17, 2623, 29) in
  validate_and_store(s18, 2624, 40, 0);

// t41: neg_crc2_v3_b0a3f (expect=0, len=2624)
fn run_t41(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 2, 74) in
  let s4 = ints_set(s3, 3, 147) in
  let s5 = ints_set(s4, 4, 128) in
  let s6 = ints_set(s5, 5, 43) in
  let s7 = ints_set(s6, 6, 52) in
  let s8 = ints_set(s7, 7, 129) in
  let s9 = ints_set(s8, 32, 134) in
  let s10 = ints_set(s9, 33, 135) in
  let s11 = ints_set(s10, 544, 134) in
  let s12 = ints_set(s11, 576, 166) in
  let s13 = ints_set(s12, 2110, 164) in
  let s14 = ints_set(s13, 2111, 165) in
  let s15 = ints_set(s14, 2112, 238) in
  let s16 = ints_set(s15, 2367, 237) in
  let s17 = ints_set(s16, 2368, 30) in
  let s18 = ints_set(s17, 2623, 21) in
  validate_and_store(s18, 2624, 41, 0);

// t42: neg_crc3_v0103_hdr (expect=0, len=9152)
fn run_t42(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 32) in
  let s5 = ints_set(s4, 3, 115) in
  let s6 = ints_set(s5, 4, 93) in
  let s7 = ints_set(s6, 5, 207) in
  let s8 = ints_set(s7, 6, 198) in
  let s9 = ints_set(s8, 7, 6) in
  let s10 = ints_set(s9, 8, 91) in
  let s11 = ints_set(s10, 9, 115) in
  let s12 = ints_set(s11, 32, 185) in
  let s13 = ints_set(s12, 33, 186) in
  let s14 = ints_set(s13, 544, 185) in
  let s15 = ints_set(s14, 576, 217) in
  let s16 = ints_set(s15, 2110, 215) in
  let s17 = ints_set(s16, 2111, 216) in
  let s18 = ints_set(s17, 2112, 69) in
  let s19 = ints_set(s18, 2367, 68) in
  let s20 = ints_set(s19, 2368, 141) in
  let s21 = ints_set(s20, 2623, 140) in
  let s22 = ints_set(s21, 4672, 195) in
  let s23 = ints_set(s22, 4673, 196) in
  let s24 = ints_set(s23, 9150, 65) in
  let s25 = ints_set(s24, 9151, 66) in
  validate_and_store(s25, 9152, 42, 0);

// t43: neg_crc3_v0103_b1240 (expect=0, len=9152)
fn run_t43(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 9152, s0) in
  let s2 = ints_set(s1, 0, 3) in
  let s3 = ints_set(s2, 1, 1) in
  let s4 = ints_set(s3, 2, 32) in
  let s5 = ints_set(s4, 3, 115) in
  let s6 = ints_set(s5, 4, 93) in
  let s7 = ints_set(s6, 5, 207) in
  let s8 = ints_set(s7, 6, 198) in
  let s9 = ints_set(s8, 7, 6) in
  let s10 = ints_set(s9, 8, 75) in
  let s11 = ints_set(s10, 9, 115) in
  let s12 = ints_set(s11, 32, 185) in
  let s13 = ints_set(s12, 33, 186) in
  let s14 = ints_set(s13, 544, 185) in
  let s15 = ints_set(s14, 576, 217) in
  let s16 = ints_set(s15, 2110, 215) in
  let s17 = ints_set(s16, 2111, 216) in
  let s18 = ints_set(s17, 2112, 69) in
  let s19 = ints_set(s18, 2367, 68) in
  let s20 = ints_set(s19, 2368, 141) in
  let s21 = ints_set(s20, 2623, 140) in
  let s22 = ints_set(s21, 4672, 194) in
  let s23 = ints_set(s22, 4673, 196) in
  let s24 = ints_set(s23, 9150, 65) in
  let s25 = ints_set(s24, 9151, 66) in
  validate_and_store(s25, 9152, 43, 0);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 15805, 0) in
  let p = ints_get(s, 15880 + idx, 0) in
  ints_set(s, 15805, acc + p);

fn run_all(s0: ints) -> ints =
  let s1 = run_t0(s0) in
  let s2 = run_t1(s1) in
  let s3 = run_t2(s2) in
  let s4 = run_t3(s3) in
  let s5 = run_t4(s4) in
  let s6 = run_t5(s5) in
  let s7 = run_t6(s6) in
  let s8 = run_t7(s7) in
  let s9 = run_t8(s8) in
  let s10 = run_t9(s9) in
  let s11 = run_t10(s10) in
  let s12 = run_t11(s11) in
  let s13 = run_t12(s12) in
  let s14 = run_t13(s13) in
  let s15 = run_t14(s14) in
  let s16 = run_t15(s15) in
  let s17 = run_t16(s16) in
  let s18 = run_t17(s17) in
  let s19 = run_t18(s18) in
  let s20 = run_t19(s19) in
  let s21 = run_t20(s20) in
  let s22 = run_t21(s21) in
  let s23 = run_t22(s22) in
  let s24 = run_t23(s23) in
  let s25 = run_t24(s24) in
  let s26 = run_t25(s25) in
  let s27 = run_t26(s26) in
  let s28 = run_t27(s27) in
  let s29 = run_t28(s28) in
  let s30 = run_t29(s29) in
  let s31 = run_t30(s30) in
  let s32 = run_t31(s31) in
  let s33 = run_t32(s32) in
  let s34 = run_t33(s33) in
  let s35 = run_t34(s34) in
  let s36 = run_t35(s35) in
  let s37 = run_t36(s36) in
  let s38 = run_t37(s37) in
  let s39 = run_t38(s38) in
  let s40 = run_t39(s39) in
  let s41 = run_t40(s40) in
  let s42 = run_t41(s41) in
  let s43 = run_t42(s42) in
  let s44 = run_t43(s43) in
  s44;

fn main(s0: ints) -> ints =
  let s1 = run_all(s0) in
  let s2 = ints_set(s1, 15805, 0) in
  let s3 = iterate(sum_pass_step, 44, s2) in
  let pc = ints_get(s3, 15805, 0) in
  let all_ok = (pc == 44) ? 1 : 0 in
  let s4 = ints_set(s3, 15872, 1313100596) in
  let s5 = ints_set(s4, 15873, all_ok) in
  let s6 = ints_set(s5, 15874, pc) in
  let s7 = ints_set(s6, 15875, 44) in
  let s8 = ints_set(s7, 15876, all_ok) in
  let s9 = ints_set(s8, 15877, all_ok) in
  let s10 = ints_set(s9, 15878, all_ok) in
  ints_set(s10, 15879, 1);
