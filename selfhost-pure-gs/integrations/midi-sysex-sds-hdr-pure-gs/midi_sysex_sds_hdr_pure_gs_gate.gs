// MIDI Sample Dump Standard (SDS) SysEx Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input MIDI SDS SysEx packet bytes (F0 7E <cc> 01/02 ... F7)
//   s[1024..1034] : parser state & outputs
//     1024=err, 1025=channel, 1026=sub_id, 1027=sample_or_pkt_num,
//     1028=sample_format, 1029=loop_type, 1030=payload_len,
//     1031=xor_cksum, 1032=bad_hi_idx, 1033=in_len, 1034=xor_acc
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x53445331)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// MIDI SDS SysEx Parser & Validator
// Error codes:
//   0 = OK
//   1 = truncated packet (in_len < 5)
//   2 = bad start byte (bytes[0] != 0xF0)
//   3 = bad terminating byte (bytes[in_len - 1] != 0xF7)
//   4 = bad universal non-realtime ID (bytes[1] != 0x7E)
//   5 = high bit set in interior body (bytes[i] >= 0x80 for 1 <= i <= in_len - 2)
//   6 = unsupported sub-ID (bytes[3] not in {1, 2})
//   7 = invalid packet length (sub_id 1 -> 21 B, sub_id 2 -> 127 B)
//   8 = 7-bit XOR checksum mismatch (sub_id 2: bytes[125] != xor(bytes[1..124]) & 0x7F)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_hi_step(s:ints, i:int, _d:int) -> ints =
  let bad = r(s, 1032) in
  bad != -1 ? s :
  let in_len = r(s, 1033) in
  let idx = i + 1 in
  idx >= in_len - 1 ? s :
  u8(s, idx) >= 128 ? w(s, 1032, idx) : s;

fn __l_xor_step(s:ints, i:int, _d:int) -> ints =
  let acc = r(s, 1034) in
  let b = u8(s, i + 1) & 127 in
  w(s, 1034, acc ^ b);

fn __l_parse_hdr(s:ints, in_len:int) -> ints =
  in_len != 21 ? __l_fail(s, 7) :
  let ch = u8(s, 2) in
  let snum = u8(s, 4) + u8(s, 5) * 128 in
  let fmt = u8(s, 6) in
  let ltype = u8(s, 19) in
  let s1 = w(w(w(s, 1025, ch), 1026, 1), 1027, snum) in
  w(w(w(s1, 1028, fmt), 1029, ltype), 1030, 16);

fn __l_check_xor(s:ints) -> ints =
  let xsum = r(s, 1034) & 127 in
  let got = u8(s, 125) in
  let ch = u8(s, 2) in
  let pnum = u8(s, 4) in
  let s1 = w(w(w(s, 1025, ch), 1026, 2), 1027, pnum) in
  let s2 = w(w(s1, 1030, 120), 1031, xsum) in
  got != xsum ? __l_fail(s2, 8) : s2;

fn __l_parse_data(s:ints, in_len:int) -> ints =
  in_len != 127 ? __l_fail(s, 7) :
  __l_check_xor(iterate(__l_xor_step, 124, w(s, 1034, 0), 0));

fn __l_after_hi(s:ints, in_len:int) -> ints =
  r(s, 1032) != -1 ? __l_fail(s, 5) :
  let sid = u8(s, 3) in
  sid == 1 ? __l_parse_hdr(s, in_len) :
  sid == 2 ? __l_parse_data(s, in_len) :
  __l_fail(s, 6);

fn parse_sds(s:ints, in_len:int) -> ints =
  let s0 = w(w(zero_range(s, 1024, 11), 1032, -1), 1033, in_len) in
  in_len < 5 ? __l_fail(s0, 1) :
  u8(s0, 0) != 240 ? __l_fail(s0, 2) :
  u8(s0, in_len - 1) != 247 ? __l_fail(s0, 3) :
  u8(s0, 1) != 126 ? __l_fail(s0, 4) :
  __l_after_hi(iterate(__l_hi_step, 128, s0, 0), in_len);

// ---------------------------------------------------------------------------
// Test-vector builders
// ---------------------------------------------------------------------------
fn put_hdr(s:ints, ch:int, sl:int, sh:int, fmt:int, ltype:int) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = w(w(w(w(s0, 0, 240), 1, 126), 2, ch), 3, 1) in
  let s2 = w(w(w(s1, 4, sl), 5, sh), 6, fmt) in
  w(w(s2, 19, ltype), 20, 247);

fn _fill_pat_step(s:ints, i:int, base_v:int) -> ints =
  w(s, 5 + i, (base_v + i) & 127);

fn _fix_xor(s:ints) -> ints =
  let sx = iterate(__l_xor_step, 124, w(s, 1034, 0), 0) in
  let xsum = r(sx, 1034) & 127 in
  w(sx, 125, xsum);

fn put_data(s:ints, ch:int, pnum:int, base_v:int) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = w(w(w(w(w(s0, 0, 240), 1, 126), 2, ch), 3, 2), 4, pnum) in
  let s2 = w(iterate(_fill_pat_step, 120, s1, base_v), 126, 247) in
  _fix_xor(s2);

fn _fill_const_step(s:ints, i:int, val:int) -> ints =
  w(s, 5 + i, val & 127);

fn put_data_const(s:ints, ch:int, pnum:int, val:int) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = w(w(w(w(w(s0, 0, 240), 1, 126), 2, ch), 3, 2), 4, pnum) in
  let s2 = w(iterate(_fill_const_step, 120, s1, val), 126, 247) in
  _fix_xor(s2);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

fn chk_hdr_xor(s:ints, idx:int) -> ints =
  w(s, 7944 + idx, r(s, 1031) == u8(s, 125) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive Dump Header (sub_id=0x01, 21 B)
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_sds(put_hdr(s, 5, 44, 2, 16, 127), 21), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1025, 5) in
  let s2  = chk_eq(s1, 2, 1026, 1) in
  let s3  = chk_eq(s2, 3, 1027, 300) in
  let s4  = chk_eq(s3, 4, 1028, 16) in
  let s5  = chk_eq(s4, 5, 1029, 127) in
  let s6  = chk_eq(s5, 6, 1030, 16) in
  let s7  = chk_eq(s6, 7, 1032, -1) in
  let s8  = chk_eq(s7, 8, 1033, 21) in
  // 9: channel=0 lower bound
  let s9  = chk_eq(parse_sds(put_hdr(s8, 0, 1, 0, 8, 0), 21), 9, 1024, 0) in
  // 10: channel=127 broadcast upper bound
  let s10 = chk_eq(parse_sds(put_hdr(s9, 127, 127, 127, 24, 1), 21), 10, 1024, 0) in
  // 11: sample_num=0, loop_type=0
  chk_eq(parse_sds(put_hdr(s10, 1, 0, 0, 12, 0), 21), 11, 1027, 0);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive Data Packet (sub_id=0x02, 127 B)
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  let s12 = chk_eq(parse_sds(put_data(s, 7, 3, 11), 127), 12, 1024, 0) in
  let s13 = chk_eq(s12, 13, 1025, 7) in
  let s14 = chk_eq(s13, 14, 1026, 2) in
  let s15 = chk_eq(s14, 15, 1027, 3) in
  let s16 = chk_eq(s15, 16, 1030, 120) in
  let s17 = chk_hdr_xor(s16, 17) in
  // 18: packet_num=0 lower bound
  let s18 = chk_eq(parse_sds(put_data(s17, 2, 0, 5), 127), 18, 1024, 0) in
  // 19: packet_num=127 upper bound
  let s19 = chk_eq(parse_sds(put_data(s18, 2, 127, 5), 127), 19, 1024, 0) in
  // 20: all-zero 120-byte payload (ch=0, pkt=0, xor=0x7E^0x02=0x7C=124)
  let s20 = chk_eq(parse_sds(put_data_const(s19, 0, 0, 0), 127), 20, 1031, 124) in
  // 21: all-0x7F 120-byte payload (ch=127, pkt=127 -> xor=0x7E^0x02=124)
  chk_eq(parse_sds(put_data_const(s20, 127, 127, 127), 127), 21, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative framing, universal ID, sub-ID
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty buffer (0 B)
  let s22 = chk_eq(parse_sds(put_hdr(s, 0, 0, 0, 16, 127), 0), 22, 1024, 1) in
  // 23: truncated (4 B)
  let s23 = chk_eq(parse_sds(put_hdr(s22, 0, 0, 0, 16, 127), 4), 23, 1024, 1) in
  // 24: bad start byte (0xF1)
  let s24 = chk_eq(parse_sds(w(put_hdr(s23, 0, 0, 0, 16, 127), 0, 241), 21), 24, 1024, 2) in
  // 25: bad start byte (0x00)
  let s25 = chk_eq(parse_sds(w(put_hdr(s24, 0, 0, 0, 16, 127), 0, 0), 21), 25, 1024, 2) in
  // 26: bad end byte on header (0xF6)
  let s26 = chk_eq(parse_sds(w(put_hdr(s25, 0, 0, 0, 16, 127), 20, 246), 21), 26, 1024, 3) in
  // 27: bad end byte on data packet (0x00)
  let s27 = chk_eq(parse_sds(w(put_data(s26, 0, 0, 1), 126, 0), 127), 27, 1024, 3) in
  // 28: bad universal ID (0x7F realtime)
  let s28 = chk_eq(parse_sds(w(put_hdr(s27, 0, 0, 0, 16, 127), 1, 127), 21), 28, 1024, 4) in
  // 29: bad universal ID (0x7D non-commercial)
  let s29 = chk_eq(parse_sds(w(put_hdr(s28, 0, 0, 0, 16, 127), 1, 125), 21), 29, 1024, 4) in
  // 30: unsupported sub-ID (0x00)
  let s30 = chk_eq(parse_sds(w(put_hdr(s29, 0, 0, 0, 16, 127), 3, 0), 21), 30, 1024, 6) in
  // 31: unsupported sub-ID (0x03 dump request)
  let s31 = chk_eq(parse_sds(w(put_hdr(s30, 0, 0, 0, 16, 127), 3, 3), 21), 31, 1024, 6) in
  // 32: unsupported sub-ID (0x7F ACK)
  chk_eq(parse_sds(w(put_hdr(s31, 0, 0, 0, 16, 127), 3, 127), 21), 32, 1024, 6);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative 7-bit purity, packet lengths, XOR checksum
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: high bit set in channel (0x80)
  let s33 = chk_eq(parse_sds(w(put_hdr(s, 0, 0, 0, 16, 127), 2, 128), 21), 33, 1024, 5) in
  // 34: high bit set in sub_id (0x81)
  let s34 = chk_eq(parse_sds(w(put_hdr(s33, 0, 0, 0, 16, 127), 3, 129), 21), 34, 1024, 5) in
  // 35: high bit set in Dump Header body (bytes[10]=0x80)
  let s35 = chk_eq(parse_sds(w(put_hdr(s34, 0, 0, 0, 16, 127), 10, 128), 21), 35, 1024, 5) in
  // 36: high bit set in Data Packet packet_num (bytes[4]=0x80)
  let s36 = chk_eq(parse_sds(w(put_data(s35, 0, 0, 1), 4, 128), 127), 36, 1024, 5) in
  // 37: high bit set in Data Packet payload (bytes[60]=0xFF)
  let s37 = chk_eq(parse_sds(w(put_data(s36, 0, 0, 1), 60, 255), 127), 37, 1024, 5) in
  // 38: high bit set in Data Packet checksum (bytes[125]=0x80)
  let s38 = chk_eq(parse_sds(w(put_data(s37, 0, 0, 1), 125, 128), 127), 38, 1024, 5) in
  // 39: Dump Header too short (20 B)
  let s39 = chk_eq(parse_sds(w(put_hdr(s38, 0, 0, 0, 16, 127), 19, 247), 20), 39, 1024, 7) in
  // 40: Dump Header too long (22 B)
  let s40 = chk_eq(parse_sds(w(w(put_hdr(s39, 0, 0, 0, 16, 127), 20, 0), 21, 247), 22), 40, 1024, 7) in
  // 41: Data Packet too short (126 B)
  let s41 = chk_eq(parse_sds(w(put_data(s40, 0, 0, 1), 125, 247), 126), 41, 1024, 7) in
  // 42: Data Packet too long (128 B)
  let s42 = chk_eq(parse_sds(w(w(put_data(s41, 0, 0, 1), 126, 0), 127, 247), 128), 42, 1024, 7) in
  // 43: Data Packet XOR checksum mismatch (flip LSB of bytes[125])
  let s43a = put_data(s42, 3, 5, 9) in
  let bad_x = u8(s43a, 125) ^ 1 in
  chk_eq(parse_sds(w(s43a, 125, bad_x), 127), 43, 1024, 8);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  let pc = r(s, 7937) in
  let tc = r(s, 7938) in
  ok == 1 ? w(w(s, 7937, pc + 1), 7938, tc + 1)
          : w(w(s, 7939, i + 1), 7938, tc + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1396986673);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
