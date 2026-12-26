// STUN (RFC 8489) + TURN ChannelData (RFC 8656) + ICE Priority/Policy (RFC 8445)
// Standalone deterministic Pure-GS zero-libc security verifier gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input packet buffer (1 byte per i32 word, masked & 255)
//   s[1024..1048] : parser outputs & scratch
//   s[7936..7943] : (overall_ok, passed, total, last_fail, stun_ok, turn_ice_ok, abi_ver=1, magic=0x5354554E)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (1..42)

// ---------------------------------------------------------------------------
// Basic helpers (strict linear s:ints, no bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn xor16(a:int, b:int) -> int =
  let aa = a & 65535 in
  let bb = b & 65535 in
  (aa | bb) - (aa & bb);

fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn u16be(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);

fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);

fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);

fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn pad4(n:int) -> int = ((n + 3) / 4) * 4;

// ---------------------------------------------------------------------------
// Split-16 IEEE 802.3 CRC-32 (reflected poly 0xEDB88320, zero signed overflow)
// ---------------------------------------------------------------------------
fn crc_bit_step(s:ints, _i:int, _d:int) -> ints =
  let hi = r(s, 1037) in
  let lo = r(s, 1038) in
  let lsb = lo & 1 in
  let nlo0 = (lo / 2) + ((hi & 1) * 32768) in
  let nhi0 = hi / 2 in
  let nhi = lsb == 1 ? xor16(nhi0, 60856) : nhi0 in // 0xEDB8
  let nlo = lsb == 1 ? xor16(nlo0, 33568) : nlo0 in // 0x8320
  w(w(s, 1037, nhi), 1038, nlo);

fn crc_byte_step(s:ints, i:int, start:int) -> ints =
  let b = u8(s, start + i) in
  let lo = xor16(r(s, 1038), b) in
  iterate(crc_bit_step, 8, w(s, 1038, lo), 0);

fn crc32_stun_fp_compute(s:ints, nbytes:int) -> ints =
  let s1 = iterate(crc_byte_step, nbytes, w(w(s, 1037, 65535), 1038, 65535), 0) in
  let hi = xor16(65535 - r(s1, 1037), 21332) in // 0x5354 ("ST")
  let lo = xor16(65535 - r(s1, 1038), 21838) in // 0x554E ("UN")
  w(w(s1, 1037, hi), 1038, lo);

// ---------------------------------------------------------------------------
// Attribute allowlist & IPv4 strict external policy helpers
// ---------------------------------------------------------------------------
fn is_known_stun_attr(t:int) -> int =
  t == 1 ? 1 :
  t == 6 ? 1 :
  t == 8 ? 1 :
  t == 9 ? 1 :
  t == 10 ? 1 :
  t == 18 ? 1 :
  t == 20 ? 1 :
  t == 21 ? 1 :
  t == 22 ? 1 :
  t == 25 ? 1 :
  t == 32 ? 1 :
  t == 36 ? 1 :
  t == 37 ? 1 :
  t == 42 ? 1 :
  t == 32802 ? 1 :
  t == 32808 ? 1 :
  t == 32809 ? 1 :
  t == 32810 ? 1 : 0;

fn is_external_ipv4_ok(a:int, b:int) -> int =
  a == 0 ? 0 :                        // unspecified 0.0.0.0/8
  a == 127 ? 0 :                      // loopback 127.0.0.0/8
  (a == 169 && b == 254) ? 0 :        // link-local 169.254.0.0/16
  a >= 224 ? 0 : 1;                   // multicast/reserved 224.0.0.0/3

fn __l_set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

// Decode XOR-{MAPPED,PEER,RELAYED}-ADDRESS (family 0x01 IPv4, len 8)
fn parse_xor_addr(s:ints, voff:int, alen:int, save_xma:int) -> ints =
  let fam = u8(s, voff + 1) in
  let xport = u16be(s, voff + 2) in
  let port = xor16(xport, 8466) in // 0x2112
  let ip0 = xor16(u8(s, voff + 4), 33) in  // 0x21
  let ip1 = xor16(u8(s, voff + 5), 18) in  // 0x12
  let ip2 = xor16(u8(s, voff + 6), 164) in // 0xA4
  let ip3 = xor16(u8(s, voff + 7), 66) in  // 0x42
  let strict = r(s, 1045) in
  alen != 8 ? __l_set_err(s, 10) :
  fam != 1 ? __l_set_err(s, 10) :
  (strict == 1 && is_external_ipv4_ok(ip0, ip1) == 0) ? __l_set_err(s, 11) :
  save_xma == 1 ? w(w(w(w(w(s, 1032, port), 1033, ip0), 1034, ip1), 1035, ip2), 1036, ip3) : s;

// Verify FINGERPRINT attribute (must be last, len=4, CRC-32 XOR 0x5354554E)
fn parse_fingerprint(s:ints, aoff:int, alen:int, next_off:int, end_off:int) -> ints =
  let s1 = w(s, 1030, 1) in
  alen != 4 ? __l_set_err(s1, 8) :
  next_off != end_off ? __l_set_err(s1, 9) :
  let s2 = crc32_stun_fp_compute(s1, aoff) in
  let ehi = u16be(s2, aoff + 4) in
  let elo = u16be(s2, aoff + 6) in
  (ehi == r(s2, 1037) && elo == r(s2, 1038)) ? w(s2, 1039, 1) : __l_set_err(s2, 9);

fn handle_stun_attr(s:ints, aoff:int, atype:int, alen:int, next_off:int, end_off:int) -> ints =
  let voff = aoff + 4 in
  atype == 6 ? (r(s, 1028) == 1 ? __l_set_err(s, 7) : w(s, 1028, 1)) :
  atype == 20 ? (r(s, 1029) == 1 ? __l_set_err(s, 7) : w(s, 1029, 1)) :
  atype == 8 ? (alen == 20 ? w(s, 1031, 1) : __l_set_err(s, 8)) :
  atype == 32 ? parse_xor_addr(s, voff, alen, 1) :
  atype == 18 ? parse_xor_addr(s, voff, alen, 0) :
  atype == 22 ? parse_xor_addr(s, voff, alen, 0) :
  atype == 36 ? (alen == 4 ? s : __l_set_err(s, 8)) :
  atype == 37 ? (alen == 0 ? s : __l_set_err(s, 8)) :
  atype == 32808 ? parse_fingerprint(s, aoff, alen, next_off, end_off) :
  atype == 32809 ? (alen == 8 ? s : __l_set_err(s, 8)) :
  atype == 32810 ? (alen == 8 ? s : __l_set_err(s, 8)) :
  (atype < 32768 && is_known_stun_attr(atype) == 0) ? __l_set_err(s, 6) : s;

fn stun_attr_step(s:ints, _i:int, _d:int) -> ints =
  let err = r(s, 1024) in
  let off = r(s, 1047) in
  let end_off = r(s, 1048) in
  (err != 0 || off >= end_off) ? s :
  off + 4 > end_off ? __l_set_err(s, 1) :
  let atype = u16be(s, off) in
  let alen = u16be(s, off + 2) in
  let plen = pad4(alen) in
  let next_off = off + 4 + plen in
  next_off > end_off ? __l_set_err(s, 1) :
  let s1 = w(w(s, 1027, r(s, 1027) + 1), 1047, next_off) in
  handle_stun_attr(s1, off, atype, alen, next_off, end_off);

fn reset_out(s:ints) -> ints = zero_range(s, 1024, 25);

fn parse_stun(s:ints, total_len:int, strict_ip:int) -> ints =
  let s0 = w(w(reset_out(s), 1045, strict_ip), 1046, total_len) in
  total_len < 20 ? __l_set_err(s0, 1) :
  let b0 = u8(s0, 0) in
  let mtype = u16be(s0, 0) in
  let mlen = u16be(s0, 2) in
  let c0 = u8(s0, 4) in
  let c1 = u8(s0, 5) in
  let c2 = u8(s0, 6) in
  let c3 = u8(s0, 7) in
  let end_off = 20 + mlen in
  (b0 & 192) != 0 ? __l_set_err(s0, 2) :
  (c0 != 33 || c1 != 18 || c2 != 164 || c3 != 66) ? __l_set_err(s0, 3) :
  (mlen & 3) != 0 ? __l_set_err(s0, 4) :
  end_off > total_len ? __l_set_err(s0, 1) :
  end_off < total_len ? __l_set_err(s0, 5) :
  iterate(stun_attr_step, 32,
    w(w(w(w(s0, 1025, mtype), 1026, mlen), 1047, 20), 1048, end_off), 0);

// ---------------------------------------------------------------------------
// TURN ChannelData (RFC 8656 §12) & ICE Priority (RFC 8445 §5.1.2.1)
// ---------------------------------------------------------------------------
fn parse_turn_channel(s:ints, total_len:int) -> ints =
  let s0 = w(reset_out(s), 1046, total_len) in
  total_len < 4 ? __l_set_err(s0, 1) :
  let ch = u16be(s0, 0) in
  let clen = u16be(s0, 2) in
  let plen = pad4(clen) in
  (ch < 16384 || ch > 32767) ? __l_set_err(s0, 12) :
  4 + clen > total_len ? __l_set_err(s0, 1) :
  total_len > 4 + plen ? __l_set_err(s0, 5) :
  w(w(s0, 1040, ch), 1041, clen);

// ICE priority = (type_pref << 24) | (local_pref << 8) | (256 - comp_id)
// Stored as (hi16, lo16) to stay strictly non-negative in signed i32.
fn eval_ice_priority(s:ints, type_pref:int, local_pref:int, comp_id:int) -> ints =
  let s0 = reset_out(s) in
  (type_pref < 0 || type_pref > 126) ? __l_set_err(s0, 13) :
  (local_pref < 0 || local_pref > 65535) ? __l_set_err(s0, 13) :
  (comp_id < 1 || comp_id > 256) ? __l_set_err(s0, 13) :
  let hi = type_pref * 256 + (local_pref / 256) in
  let lo = (local_pref & 255) * 256 + (256 - comp_id) in
  w(w(s0, 1043, hi), 1044, lo);

// ---------------------------------------------------------------------------
// Check recorders & STUN packet builders
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, idx:int, slot:int, exp:int) -> ints =
  w(s, 7943 + idx, r(s, slot) == exp ? 1 : 0);

fn chk_eq2(s:ints, idx:int, slot1:int, exp1:int, slot2:int, exp2:int) -> ints =
  let ok = (r(s, slot1) == exp1 && r(s, slot2) == exp2) ? 1 : 0 in
  w(s, 7943 + idx, ok);

fn chk_eq3(s:ints, idx:int, slot1:int, exp1:int, slot2:int, exp2:int, slot3:int, exp3:int) -> ints =
  let ok = (r(s, slot1) == exp1 && r(s, slot2) == exp2 && r(s, slot3) == exp3) ? 1 : 0 in
  w(s, 7943 + idx, ok);

fn chk_eq5(s:ints, idx:int, a:int, ea:int, b:int, eb:int, c:int, ec:int, d:int, ed:int, e:int, ee:int) -> ints =
  let ok = (r(s, a) == ea && r(s, b) == eb && r(s, c) == ec && r(s, d) == ed && r(s, e) == ee) ? 1 : 0 in
  w(s, 7943 + idx, ok);

fn put_stun_hdr(s:ints, t_hi:int, t_lo:int, mlen:int) -> ints =
  let s1 = wb8(s, 0, t_hi, t_lo, mlen / 256, mlen & 255, 33, 18, 164, 66) in
  let s2 = wb8(s1, 8, 1, 2, 3, 4, 5, 6, 7, 8) in
  wb4(s2, 16, 9, 10, 11, 12);

// Vector 1: Binding Request + FINGERPRINT (28B, FP=0x5b20f9cc)
fn put_v1_fp(s:ints) -> ints =
  wb8(put_stun_hdr(s, 0, 1, 8), 20, 128, 40, 0, 4, 91, 32, 249, 204);

// Vector 2: Binding Success + XOR-MAPPED-ADDRESS (203.0.113.5:54321) + FINGERPRINT (40B, FP=0x7f5a2ad9)
fn put_v2_xma_fp(s:ints) -> ints =
  let s1 = wb8(put_stun_hdr(s, 1, 1, 20), 20, 0, 32, 0, 8, 0, 1, 245, 35) in
  let s2 = wb4(s1, 28, 234, 18, 213, 71) in
  wb8(s2, 32, 128, 40, 0, 4, 127, 90, 42, 217);

// Build 32B STUN packet with one XOR addr attribute (type at t_lo) and given IPv4 bytes
fn put_xaddr_pkt(s:ints, t_lo:int, ip0:int, ip1:int, ip2:int, ip3:int) -> ints =
  let s1 = wb8(put_stun_hdr(s, 0, 1, 12), 20, 0, t_lo, 0, 8, 0, 1, 33, 18) in
  wb4(s1, 28, xor16(ip0, 33), xor16(ip1, 18), xor16(ip2, 164), xor16(ip3, 66));

// ---------------------------------------------------------------------------
// Checks 1..15: STUN Header Framing & FINGERPRINT CRC-32
// ---------------------------------------------------------------------------
fn run_c1_c15(s:ints) -> ints =
  // 1: valid bare 20B Binding Request
  let s1 = chk_eq3(parse_stun(put_stun_hdr(s, 0, 1, 0), 20, 1), 1, 1024, 0, 1025, 1, 1026, 0) in
  // 2: valid V1 Binding Request + FINGERPRINT (28B)
  let s2 = chk_eq3(parse_stun(put_v1_fp(s1), 28, 1), 2, 1024, 0, 1027, 1, 1039, 1) in
  // 3: valid V2 Binding Success + XMA + FINGERPRINT (40B)
  let s3 = chk_eq3(parse_stun(put_v2_xma_fp(s2), 40, 1), 3, 1024, 0, 1027, 2, 1039, 1) in
  // 4: V2 decoded XOR-MAPPED-ADDRESS == 203.0.113.5:54321
  let s4 = chk_eq5(s3, 4, 1032, 54321, 1033, 203, 1034, 0, 1035, 113, 1036, 5) in
  // 5: truncated header (19B)
  let s5 = chk_eq(parse_stun(put_stun_hdr(s4, 0, 1, 0), 19, 1), 5, 1024, 1) in
  // 6: top 2 bits != 00 (0x40)
  let s6 = chk_eq(parse_stun(put_stun_hdr(s5, 64, 1, 0), 20, 1), 6, 1024, 2) in
  // 7: top 2 bits != 00 (0x80)
  let s7 = chk_eq(parse_stun(put_stun_hdr(s6, 128, 1, 0), 20, 1), 7, 1024, 2) in
  // 8: bad magic cookie byte 4
  let s8 = chk_eq(parse_stun(wb1(put_stun_hdr(s7, 0, 1, 0), 4, 34), 20, 1), 8, 1024, 3) in
  // 9: bad magic cookie byte 7
  let s9 = chk_eq(parse_stun(wb1(put_stun_hdr(s8, 0, 1, 0), 7, 67), 20, 1), 9, 1024, 3) in
  // 10: msg_len not multiple of 4 (6)
  let s10 = chk_eq(parse_stun(put_stun_hdr(s9, 0, 1, 6), 26, 1), 10, 1024, 4) in
  // 11: msg_len > buffer
  let s11 = chk_eq(parse_stun(put_stun_hdr(s10, 0, 1, 8), 24, 1), 11, 1024, 1) in
  // 12: trailing bytes
  let s12 = chk_eq(parse_stun(put_stun_hdr(s11, 0, 1, 0), 24, 1), 12, 1024, 5) in
  // 13: corrupted FINGERPRINT (flip last byte)
  let s13 = chk_eq(parse_stun(wb1(put_v1_fp(s12), 27, 205), 28, 1), 13, 1024, 9) in
  // 14: FINGERPRINT wrong length (8 != 4)
  let s14 = chk_eq(parse_stun(wb8(put_stun_hdr(s13, 0, 1, 12), 20, 128, 40, 0, 8, 0, 0, 0, 0), 32, 1), 14, 1024, 8) in
  // 15: FINGERPRINT not last attribute (followed by USE-CANDIDATE 0x0025 len 0)
  let fp_nl = wb4(put_v1_fp(wb1(s14, 3, 12)), 28, 0, 37, 0, 0) in
  chk_eq(parse_stun(wb1(fp_nl, 3, 12), 32, 1), 15, 1024, 9);

// ---------------------------------------------------------------------------
// Checks 16..28: STUN Attributes, Padding, Duplicates & Unknown Guards
// ---------------------------------------------------------------------------
fn run_c16_c28(s:ints) -> ints =
  // 16: unknown comprehension-required attribute (0x007F) rejected
  let s1 = chk_eq(parse_stun(wb4(put_stun_hdr(s, 0, 1, 4), 20, 0, 127, 0, 0), 24, 1), 16, 1024, 6) in
  // 17: unknown comprehension-optional attribute (0x8055) allowed
  let s2 = chk_eq2(parse_stun(wb4(put_stun_hdr(s1, 0, 1, 4), 20, 128, 85, 0, 0), 24, 1), 17, 1024, 0, 1027, 1) in
  // 18: SOFTWARE (0x8022) len=3 with 1B pad -> 8B total attr
  let sw = wb8(put_stun_hdr(s2, 0, 1, 8), 20, 128, 34, 0, 3, 103, 115, 49, 0) in
  let s3 = chk_eq2(parse_stun(sw, 28, 1), 18, 1024, 0, 1027, 1) in
  // 19: attribute len overflows message
  let s4 = chk_eq(parse_stun(wb4(put_stun_hdr(s3, 0, 1, 4), 20, 128, 34, 0, 8), 24, 1), 19, 1024, 1) in
  // 20: duplicate USERNAME (0x0006) rejected
  let u2 = wb4(wb8(put_stun_hdr(s4, 0, 1, 16), 20, 0, 6, 0, 1, 97, 0, 0, 0), 28, 0, 6, 0, 1) in
  let s5 = chk_eq(parse_stun(wb4(u2, 32, 98, 0, 0, 0), 36, 1), 20, 1024, 7) in
  // 21: duplicate REALM (0x0014) rejected
  let r2 = wb4(wb8(put_stun_hdr(s5, 0, 1, 16), 20, 0, 20, 0, 1, 114, 0, 0, 0), 28, 0, 20, 0, 1) in
  let s6 = chk_eq(parse_stun(wb4(r2, 32, 114, 0, 0, 0), 36, 1), 21, 1024, 7) in
  // 22: single USERNAME + single REALM allowed
  let ur = wb4(wb8(put_stun_hdr(s6, 0, 1, 16), 20, 0, 6, 0, 1, 97, 0, 0, 0), 28, 0, 20, 0, 1) in
  let s7 = chk_eq3(parse_stun(wb4(ur, 32, 114, 0, 0, 0), 36, 1), 22, 1024, 0, 1028, 1, 1029, 1) in
  // 23: MESSAGE-INTEGRITY (0x0008) len=20 valid
  let s8 = chk_eq2(parse_stun(wb4(zero_range(put_stun_hdr(s7, 0, 1, 24), 24, 20), 20, 0, 8, 0, 20), 44, 1), 23, 1024, 0, 1031, 1) in
  // 24: MESSAGE-INTEGRITY bad len=16 rejected
  let s9 = chk_eq(parse_stun(wb4(zero_range(put_stun_hdr(s8, 0, 1, 20), 24, 16), 20, 0, 8, 0, 16), 40, 1), 24, 1024, 8) in
  // 25: PRIORITY (0x0024) len=4 valid
  let s10 = chk_eq(parse_stun(wb8(put_stun_hdr(s9, 0, 1, 8), 20, 0, 36, 0, 4, 110, 0, 0, 255), 28, 1), 25, 1024, 0) in
  // 26: PRIORITY bad len=8 rejected
  let s11 = chk_eq(parse_stun(wb4(zero_range(put_stun_hdr(s10, 0, 1, 12), 24, 8), 20, 0, 36, 0, 8), 32, 1), 26, 1024, 8) in
  // 27: USE-CANDIDATE (0x0025) len=0 valid
  let s12 = chk_eq(parse_stun(wb4(put_stun_hdr(s11, 0, 1, 4), 20, 0, 37, 0, 0), 24, 1), 27, 1024, 0) in
  // 28: ICE-CONTROLLING (0x802A) bad len=4 rejected
  chk_eq(parse_stun(wb8(put_stun_hdr(s12, 0, 1, 8), 20, 128, 42, 0, 4, 1, 2, 3, 4), 28, 1), 28, 1024, 8);

// ---------------------------------------------------------------------------
// Checks 29..34: Strict External Policy on Candidate / Peer / Relay IPs
// ---------------------------------------------------------------------------
fn run_c29_c34(s:ints) -> ints =
  // 29: public XOR-PEER-ADDRESS 198.51.100.10 allowed
  let s1 = chk_eq(parse_stun(put_xaddr_pkt(s, 18, 198, 51, 100, 10), 32, 1), 29, 1024, 0) in
  // 30: loopback XOR-PEER-ADDRESS 127.0.0.1 rejected in strict mode
  let s2 = chk_eq(parse_stun(put_xaddr_pkt(s1, 18, 127, 0, 0, 1), 32, 1), 30, 1024, 11) in
  // 31: unspecified XOR-RELAYED-ADDRESS 0.0.0.0 rejected in strict mode
  let s3 = chk_eq(parse_stun(put_xaddr_pkt(s2, 22, 0, 0, 0, 0), 32, 1), 31, 1024, 11) in
  // 32: link-local XOR-PEER-ADDRESS 169.254.1.2 rejected in strict mode
  let s4 = chk_eq(parse_stun(put_xaddr_pkt(s3, 18, 169, 254, 1, 2), 32, 1), 32, 1024, 11) in
  // 33: multicast XOR-MAPPED-ADDRESS 224.0.0.1 rejected in strict mode
  let s5 = chk_eq(parse_stun(put_xaddr_pkt(s4, 32, 224, 0, 0, 1), 32, 1), 33, 1024, 11) in
  // 34: invalid XMA address family (0x02 with len=8) rejected
  let badf = wb4(wb8(put_stun_hdr(s5, 0, 1, 12), 20, 0, 32, 0, 8, 0, 2, 33, 18), 28, 0, 0, 0, 0) in
  chk_eq(parse_stun(badf, 32, 1), 34, 1024, 10);

// ---------------------------------------------------------------------------
// Checks 35..42: TURN ChannelData (RFC 8656) & ICE Priority (RFC 8445)
// ---------------------------------------------------------------------------
fn run_c35_c42(s:ints) -> ints =
  // 35: valid ChannelData ch=0x4000 (16384), len=4, total=8
  let s1 = chk_eq3(parse_turn_channel(wb4(s, 0, 64, 0, 0, 4), 8), 35, 1024, 0, 1040, 16384, 1041, 4) in
  // 36: valid ChannelData ch=0x7FFF (32767), len=5 (padded to 8), total=12
  let s2 = chk_eq3(parse_turn_channel(wb4(s1, 0, 127, 255, 0, 5), 12), 36, 1024, 0, 1040, 32767, 1041, 5) in
  // 37: ChannelData ch=0x3FFF (below 0x4000) rejected
  let s3 = chk_eq(parse_turn_channel(wb4(s2, 0, 63, 255, 0, 0), 4), 37, 1024, 12) in
  // 38: ChannelData ch=0x8000 (above 0x7FFF) rejected
  let s4 = chk_eq(parse_turn_channel(wb4(s3, 0, 128, 0, 0, 0), 4), 38, 1024, 12) in
  // 39: ChannelData truncated payload (len=8, total=8)
  let s5 = chk_eq(parse_turn_channel(wb4(s4, 0, 64, 1, 0, 8), 8), 39, 1024, 1) in
  // 40: ChannelData excess trailing bytes (len=4, total=16)
  let s6 = chk_eq(parse_turn_channel(wb4(s5, 0, 64, 1, 0, 4), 16), 40, 1024, 5) in
  // 41: ICE priority host (type=126, local=65535, comp=1) -> hi=32511, lo=65535
  let s7 = chk_eq3(eval_ice_priority(s6, 126, 65535, 1), 41, 1024, 0, 1043, 32511, 1044, 65535) in
  // 42: ICE priority rejects invalid type_pref=127 & comp_id=0
  let s8 = eval_ice_priority(s7, 127, 100, 1) in
  let ok42a = r(s8, 1024) == 13 ? 1 : 0 in
  let s9 = eval_ice_priority(s8, 100, 100, 0) in
  let ok42 = (ok42a == 1 && r(s9, 1024) == 13) ? 1 : 0 in
  w(s9, 7943 + 42, ok42);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1398035790);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c35_c42(run_c29_c34(run_c16_c28(run_c1_c15(zero_range(s, 7936, 50))))), 0));
