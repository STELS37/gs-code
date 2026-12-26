// QUIC (RFC 9000 & RFC 9369 QUICv2) Packet Header, Version Negotiation & Retry Guard
// Standalone deterministic Pure-GS zero-libc security verifier gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1499]    : input QUIC packet buffer (1 byte per i32 word, masked & 255)
//   s[2048..2068] : parser outputs & scratch
//   s[7936..7943] : (overall_ok, passed, total, last_fail, long_ok, sec_ok, abi_ver=1, magic=0x51554943)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (1..42)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (no signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn u16be(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_err(s:ints, code:int) -> ints =
  r(s, 2048) == 0 ? w(s, 2048, code) : s;

fn reset_out(s:ints) -> ints = zero_range(s, 2048, 22);

// ---------------------------------------------------------------------------
// RFC 9000 Variable-Length Integer decoder (1/2/4/8-byte, strict minimal)
// Writes: 2057=vi_len, 2058=vi_val, 2059=vi_next, 2060=vi_ok, 2061=vi_hi
// ---------------------------------------------------------------------------
fn __l_vi_fail(s:ints, code:int) -> ints =
  w(__l_err(s, code), 2060, 0);

fn __l_vi_ok(s:ints, vlen:int, val:int, hi:int, next_off:int) -> ints =
  w(w(w(w(w(s, 2057, vlen), 2058, val), 2059, next_off), 2060, 1), 2061, hi);

fn decode_varint(s:ints, off:int, end_off:int) -> ints =
  off >= end_off ? __l_vi_fail(s, 1) :
  let b0 = u8(s, off) in
  let p = (b0 & 192) / 64 in
  let v0 = b0 & 63 in
  p == 0 ? __l_vi_ok(s, 1, v0, 0, off + 1) :
  p == 1 ? (
    off + 2 > end_off ? __l_vi_fail(s, 1) :
    let val = v0 * 256 + u8(s, off + 1) in
    val < 64 ? __l_vi_fail(s, 6) :
    __l_vi_ok(s, 2, val, 0, off + 2)
  ) :
  p == 2 ? (
    off + 4 > end_off ? __l_vi_fail(s, 1) :
    let hi = v0 * 256 + u8(s, off + 1) in
    let lo = u8(s, off + 2) * 256 + u8(s, off + 3) in
    hi == 0 && lo < 16384 ? __l_vi_fail(s, 6) :
    hi > 0 ? __l_vi_fail(s, 6) :
    __l_vi_ok(s, 4, lo, hi, off + 4)
  ) :
  // p == 3 (8-byte varint): bounds check, reject overlong (< 2^30) and > 64KB packet lengths
  off + 8 > end_off ? __l_vi_fail(s, 1) :
  __l_vi_fail(s, 6);

// ---------------------------------------------------------------------------
// Version Negotiation duplicate check (all pairs in s[start..start+4*cnt])
// ---------------------------------------------------------------------------
fn vn_eq4(s:ints, a:int, b:int) -> int =
  (u8(s, a) == u8(s, b) && u8(s, a + 1) == u8(s, b + 1) &&
   u8(s, a + 2) == u8(s, b + 2) && u8(s, a + 3) == u8(s, b + 3)) ? 1 : 0;

fn vn_inner_step(s:ints, j:int, i:int) -> ints =
  let base = r(s, 2066) in
  let cnt = r(s, 2056) in
  let jj = i + 1 + j in
  jj >= cnt ? s :
  vn_eq4(s, base + i * 4, base + jj * 4) == 1 ? w(s, 2065, 1) : s;

fn vn_outer_step(s:ints, i:int, _d:int) -> ints =
  let cnt = r(s, 2056) in
  (i + 1 >= cnt || r(s, 2065) == 1) ? s :
  iterate(vn_inner_step, 16, s, i);

fn parse_vn(s:ints, off:int, total_len:int) -> ints =
  let rem = total_len - off in
  (rem <= 0 || (rem & 3) != 0) ? __l_err(s, 5) :
  let cnt = rem / 4 in
  let s1 = w(w(w(s, 2051, 4), 2056, cnt), 2066, off) in
  let s2 = iterate(vn_outer_step, 16, s1, 0) in
  r(s2, 2065) == 1 ? __l_err(s2, 5) : s2;

// ---------------------------------------------------------------------------
// Long Header packet body validators (Initial, 0-RTT, Handshake, Retry)
// ---------------------------------------------------------------------------
fn parse_retry(s:ints, off:int, total_len:int) -> ints =
  let rem = total_len - off in
  rem < 17 ? __l_err(s, 8) :
  w(w(s, 2054, rem - 16), 2068, 1);

fn parse_initial(s:ints, off:int, total_len:int) -> ints =
  let s1 = decode_varint(s, off, total_len) in
  r(s1, 2060) == 0 ? s1 :
  let tok_len = r(s1, 2058) in
  let after_tok = r(s1, 2059) + tok_len in
  after_tok > total_len ? __l_err(s1, 1) :
  let s2 = w(s1, 2054, tok_len) in
  let s3 = decode_varint(s2, after_tok, total_len) in
  r(s3, 2060) == 0 ? s3 :
  let pkt_len = r(s3, 2058) in
  let payload_end = r(s3, 2059) + pkt_len in
  pkt_len < 1 ? __l_err(s3, 9) :
  payload_end > total_len ? __l_err(s3, 1) :
  (r(s3, 2063) == 1 && total_len < 1200) ? __l_err(s3, 7) :
  w(s3, 2055, pkt_len);

fn parse_len_pkt(s:ints, off:int, total_len:int) -> ints =
  let s1 = decode_varint(s, off, total_len) in
  r(s1, 2060) == 0 ? s1 :
  let pkt_len = r(s1, 2058) in
  let payload_end = r(s1, 2059) + pkt_len in
  pkt_len < 1 ? __l_err(s1, 9) :
  payload_end > total_len ? __l_err(s1, 1) :
  w(s1, 2055, pkt_len);

fn map_pkt_type(vkind:int, raw_pt:int) -> int =
  // vkind=1 (QUICv1): 0=Init, 1=0RTT, 2=HS, 3=Retry
  // vkind=2 (QUICv2): 1=Init, 2=0RTT, 3=HS, 0=Retry
  vkind == 2 ? (raw_pt == 1 ? 0 : raw_pt == 2 ? 1 : raw_pt == 3 ? 2 : 3) : raw_pt;

fn parse_long_header(s:ints, total_len:int) -> ints =
  total_len < 7 ? __l_err(s, 1) :
  let b0 = u8(s, 0) in
  let vhi = u16be(s, 1) in
  let vlo = u16be(s, 3) in
  let is_vn = (vhi == 0 && vlo == 0) ? 1 : 0 in
  let is_v1 = (vhi == 0 && vlo == 1) ? 1 : 0 in
  let is_v2 = (vhi == 27443 && vlo == 17359) ? 1 : 0 in // 0x6B3343CF
  let vkind = is_vn == 1 ? 0 : is_v1 == 1 ? 1 : is_v2 == 1 ? 2 : 3 in
  let fixed = (b0 & 64) == 64 ? 1 : 0 in
  let raw_pt = (b0 & 48) / 16 in
  let pt = map_pkt_type(vkind, raw_pt) in
  let dlen = u8(s, 5) in
  let s0 = w(w(s, 2049, 1), 2050, vkind) in
  (is_vn == 0 && fixed == 0) ? __l_err(s0, 2) :
  (is_vn == 0 && vkind == 3 && r(s0, 2062) == 1) ? __l_err(s0, 4) :
  dlen > 20 ? __l_err(s0, 3) :
  6 + dlen >= total_len ? __l_err(s0, 1) :
  let slen = u8(s, 6 + dlen) in
  slen > 20 ? __l_err(s0, 3) :
  let after_ids = 7 + dlen + slen in
  after_ids > total_len ? __l_err(s0, 1) :
  let s1 = w(w(w(s0, 2052, dlen), 2053, slen), 2051, pt) in
  is_vn == 1 ? parse_vn(s1, after_ids, total_len) :
  pt == 0 ? parse_initial(s1, after_ids, total_len) :
  pt == 3 ? parse_retry(s1, after_ids, total_len) :
  parse_len_pkt(s1, after_ids, total_len);

fn parse_short_header(s:ints, total_len:int) -> ints =
  let b0 = u8(s, 0) in
  let dlen = r(s, 2067) in
  let s0 = w(w(s, 2049, 0), 2051, 5) in
  (b0 & 64) != 64 ? __l_err(s0, 2) :
  dlen > 20 ? __l_err(s0, 3) :
  total_len < 1 + dlen + 1 ? __l_err(s0, 1) :
  w(s0, 2052, dlen);

fn parse_quic(s:ints, total_len:int, strict_ver:int, check_min_init:int, short_dlen:int) -> ints =
  let s0 = w(w(w(w(reset_out(s), 2062, strict_ver), 2063, check_min_init), 2064, total_len), 2067, short_dlen) in
  total_len < 1 ? __l_err(s0, 1) :
  (u8(s0, 0) & 128) != 0 ? parse_long_header(s0, total_len) : parse_short_header(s0, total_len);

// ---------------------------------------------------------------------------
// Check helpers & packet builders
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, idx:int, slot:int, exp:int) -> ints =
  w(s, 7943 + idx, r(s, slot) == exp ? 1 : 0);

fn chk_eq2(s:ints, idx:int, a:int, ea:int, b:int, eb:int) -> ints =
  w(s, 7943 + idx, (r(s, a) == ea && r(s, b) == eb) ? 1 : 0);

fn chk_eq3(s:ints, idx:int, a:int, ea:int, b:int, eb:int, c:int, ec:int) -> ints =
  w(s, 7943 + idx, (r(s, a) == ea && r(s, b) == eb && r(s, c) == ec) ? 1 : 0);

fn put_lh_v1(s:ints, b0:int, dlen:int, slen:int) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wb8(s0, 0, b0, 0, 0, 0, 1, dlen, 17, 34) in
  wb1(s1, 6 + dlen, slen);

fn put_lh_v2(s:ints, b0:int, dlen:int, slen:int) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wb8(s0, 0, b0, 107, 51, 67, 207, dlen, 17, 34) in
  wb1(s1, 6 + dlen, slen);

fn put_vn_hdr(s:ints, b0:int, dlen:int, slen:int) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wb8(s0, 0, b0, 0, 0, 0, 0, dlen, 17, 34) in
  wb1(s1, 6 + dlen, slen);

// ---------------------------------------------------------------------------
// Checks 1..15: Long Header, Version Allowlist, Fixed Bit & CID Bounds
// ---------------------------------------------------------------------------
fn run_c1_c15(s:ints) -> ints =
  // 1: valid QUICv1 Initial (b0=0xC0, dlen=4, slen=4, tok=0, pkt_len=4, total=1200)
  let p1 = wb4(put_lh_v1(zero_range(s, 0, 1200), 192, 4, 4), 15, 0, 4, 1, 2) in
  let s1 = chk_eq3(parse_quic(p1, 1200, 1, 1, 0), 1, 2048, 0, 2050, 1, 2051, 0) in
  // 2: valid QUICv2 Initial (b0=0xD0, raw_pt=1 -> pt=0)
  let p2 = wb4(put_lh_v2(zero_range(s1, 0, 1200), 208, 4, 4), 15, 0, 4, 1, 2) in
  let s2 = chk_eq3(parse_quic(p2, 1200, 1, 1, 0), 2, 2048, 0, 2050, 2, 2051, 0) in
  // 3: QUICv1 Handshake (b0=0xE0 -> pt=2, pkt_len=4)
  let p3 = wb4(put_lh_v1(s2, 224, 4, 4), 15, 4, 1, 2, 3) in
  let s3 = chk_eq3(parse_quic(p3, 20, 1, 1, 0), 3, 2048, 0, 2051, 2, 2055, 4) in
  // 4: QUICv1 0-RTT (b0=0xD0 -> pt=1, pkt_len=3)
  let p4 = wb4(put_lh_v1(s3, 208, 4, 4), 15, 3, 1, 2, 3) in
  let s4 = chk_eq3(parse_quic(p4, 19, 1, 1, 0), 4, 2048, 0, 2051, 1, 2055, 3) in
  // 5: QUICv2 Handshake (b0=0xF0, raw_pt=3 -> pt=2)
  let p5 = wb4(put_lh_v2(s4, 240, 4, 4), 15, 2, 1, 2, 0) in
  let s5 = chk_eq2(parse_quic(p5, 18, 1, 1, 0), 5, 2048, 0, 2051, 2) in
  // 6: empty buffer rejected
  let s6 = chk_eq(parse_quic(s5, 0, 1, 1, 0), 6, 2048, 1) in
  // 7: truncated Long Header (6B)
  let s7 = chk_eq(parse_quic(s6, 6, 1, 1, 0), 7, 2048, 1) in
  // 8: Fixed Bit == 0 on QUICv1 Initial (0x80) rejected
  let s8 = chk_eq(parse_quic(put_lh_v1(s7, 128, 4, 4), 24, 1, 1, 0), 8, 2048, 2) in
  // 9: Unknown version downgrade (0xFF00001D draft-29) rejected in strict mode
  let p9 = wb8(s8, 0, 192, 255, 0, 0, 29, 4, 1, 2) in
  let s9 = chk_eq(parse_quic(p9, 24, 1, 1, 0), 9, 2048, 4) in
  // 10: Unknown version allowed when strict_ver=0
  let p10 = wb8(s9, 0, 192, 255, 0, 0, 29, 4, 1, 2) in
  let s10 = chk_eq2(parse_quic(wb4(wb1(p10, 10, 4), 15, 0, 2, 1, 2), 19, 0, 0, 0), 10, 2048, 0, 2050, 3) in
  // 11: DCID len = 20 allowed (max)
  let p11 = wb4(put_lh_v1(s10, 224, 20, 0), 27, 2, 1, 2, 0) in
  let s11 = chk_eq2(parse_quic(p11, 30, 1, 0, 0), 11, 2048, 0, 2052, 20) in
  // 12: DCID len = 21 rejected
  let s12 = chk_eq(parse_quic(put_lh_v1(s11, 224, 21, 0), 40, 1, 0, 0), 12, 2048, 3) in
  // 13: SCID len = 20 allowed (max)
  let p13 = wb4(put_lh_v1(s12, 224, 0, 20), 27, 2, 1, 2, 0) in
  let s13 = chk_eq2(parse_quic(p13, 30, 1, 0, 0), 13, 2048, 0, 2053, 20) in
  // 14: SCID len = 21 rejected
  let s14 = chk_eq(parse_quic(put_lh_v1(s13, 224, 0, 21), 40, 1, 0, 0), 14, 2048, 3) in
  // 15: DCID len extends past buffer
  chk_eq(parse_quic(put_lh_v1(s14, 224, 10, 0), 12, 1, 0, 0), 15, 2048, 1);

// ---------------------------------------------------------------------------
// Checks 16..27: Initial Anti-Amplification, Retry Integrity Tag & Varints
// ---------------------------------------------------------------------------
fn run_c16_c27(s:ints) -> ints =
  // 16: Initial < 1200 B (1199 B) rejected in strict anti-amplification mode
  let p16 = wb4(put_lh_v1(zero_range(s, 0, 1200), 192, 4, 4), 15, 0, 4, 1, 2) in
  let s1 = chk_eq(parse_quic(p16, 1199, 1, 1, 0), 16, 2048, 7) in
  // 17: Initial < 1200 B allowed when check_min_init=0
  let p17 = wb4(put_lh_v1(s1, 192, 4, 4), 15, 0, 4, 1, 2) in
  let s2 = chk_eq2(parse_quic(p17, 21, 1, 0, 0), 17, 2048, 0, 2055, 4) in
  // 18: Initial with 4B token (tok_len=4, pkt_len=4)
  let p18 = wb8(put_lh_v1(s2, 192, 4, 4), 15, 4, 9, 9, 9, 9, 4, 1, 2) in
  let s3 = chk_eq2(parse_quic(p18, 25, 1, 0, 0), 18, 2048, 0, 2054, 4) in
  // 19: Initial token overflows packet
  let p19 = wb8(put_lh_v1(s3, 192, 4, 4), 15, 50, 9, 9, 9, 9, 4, 1, 2) in
  let s4 = chk_eq(parse_quic(p19, 25, 1, 0, 0), 19, 2048, 1) in
  // 20: Initial pkt_len == 0 rejected
  let s5 = chk_eq(parse_quic(wb4(put_lh_v1(s4, 192, 4, 4), 15, 0, 0, 0, 0), 17, 1, 0, 0), 20, 2048, 9) in
  // 21: valid QUICv1 Retry (b0=0xF0, 4B token + 16B tag = 20B after ids at off=15 => total=35)
  let s6 = chk_eq3(parse_quic(put_lh_v1(s5, 240, 4, 4), 35, 1, 1, 0), 21, 2048, 0, 2054, 4, 2068, 1) in
  // 22: valid QUICv2 Retry (b0=0xC0, raw_pt=0 -> pt=3)
  let s7 = chk_eq3(parse_quic(put_lh_v2(s6, 192, 4, 4), 32, 1, 1, 0), 22, 2048, 0, 2051, 3, 2068, 1) in
  // 23: Retry with empty token (exactly 16B after ids) rejected
  let s8 = chk_eq(parse_quic(put_lh_v1(s7, 240, 4, 4), 31, 1, 1, 0), 23, 2048, 8) in
  // 24: Retry with truncated integrity tag (15B) rejected
  let s9 = chk_eq(parse_quic(put_lh_v1(s8, 240, 4, 4), 30, 1, 1, 0), 24, 2048, 8) in
  // 25: Handshake pkt_len exceeds buffer
  let s10 = chk_eq(parse_quic(wb4(put_lh_v1(s9, 224, 4, 4), 15, 10, 0, 0, 0), 20, 1, 0, 0), 25, 2048, 1) in
  // 26: Handshake 2B varint pkt_len (0x40, 0x40 = 64) valid
  let s11 = chk_eq2(parse_quic(wb4(put_lh_v1(zero_range(s10, 0, 90), 224, 4, 4), 15, 64, 64, 0, 0), 81, 1, 0, 0), 26, 2048, 0, 2055, 64) in
  // 27: Non-minimal 2B varint (0x40, 0x3F = 63) rejected
  chk_eq(parse_quic(wb4(put_lh_v1(s11, 224, 4, 4), 15, 64, 63, 0, 0), 81, 1, 0, 0), 27, 2048, 6);

// ---------------------------------------------------------------------------
// Checks 28..35: Version Negotiation & Duplicate/Empty/Alignment Guards
// ---------------------------------------------------------------------------
fn run_c28_c35(s:ints) -> ints =
  // 28: valid VN with Fixed Bit=0 (0x80) and 2 versions [v1, v2] (off=15, total=23)
  let vn1 = wb8(put_vn_hdr(s, 128, 4, 4), 15, 0, 0, 0, 1, 107, 51, 67, 207) in
  let s1 = chk_eq3(parse_quic(vn1, 23, 1, 1, 0), 28, 2048, 0, 2051, 4, 2056, 2) in
  // 29: valid VN with Fixed Bit=1 (0xC0) and 1 version [v1]
  let s2 = chk_eq2(parse_quic(wb4(put_vn_hdr(s1, 192, 4, 4), 15, 0, 0, 0, 1), 19, 1, 1, 0), 29, 2048, 0, 2056, 1) in
  // 30: empty VN version list rejected
  let s3 = chk_eq(parse_quic(put_vn_hdr(s2, 128, 4, 4), 15, 1, 1, 0), 30, 2048, 5) in
  // 31: VN list not multiple of 4 (6B) rejected
  let s4 = chk_eq(parse_quic(put_vn_hdr(s3, 128, 4, 4), 21, 1, 1, 0), 31, 2048, 5) in
  // 32: VN duplicate versions [v1, v1] rejected
  let vn_dup = wb8(put_vn_hdr(s4, 128, 4, 4), 15, 0, 0, 0, 1, 0, 0, 0, 1) in
  let s5 = chk_eq(parse_quic(vn_dup, 23, 1, 1, 0), 32, 2048, 5) in
  // 33: VN duplicate non-adjacent [v1, v2, v1] rejected
  let vn_d3 = wb4(wb8(put_vn_hdr(s5, 128, 4, 4), 15, 0, 0, 0, 1, 107, 51, 67, 207), 23, 0, 0, 0, 1) in
  let s6 = chk_eq(parse_quic(vn_d3, 27, 1, 1, 0), 33, 2048, 5) in
  // 34: VN with 3 distinct versions allowed
  let vn_3 = wb4(wb8(put_vn_hdr(s6, 128, 4, 4), 15, 0, 0, 0, 1, 107, 51, 67, 207), 23, 0, 0, 0, 2) in
  let s7 = chk_eq2(parse_quic(vn_3, 27, 1, 1, 0), 34, 2048, 0, 2056, 3) in
  // 35: VN DCID len > 20 rejected
  chk_eq(parse_quic(put_vn_hdr(s7, 128, 21, 4), 40, 1, 1, 0), 35, 2048, 3);

// ---------------------------------------------------------------------------
// Checks 36..42: Short Header & Varint Edge Cases
// ---------------------------------------------------------------------------
fn run_c36_c42(s:ints) -> ints =
  // 36: valid Short Header (0x40, dlen=8, total=10)
  let s1 = chk_eq3(parse_quic(wb1(s, 0, 64), 10, 1, 1, 8), 36, 2048, 0, 2049, 0, 2051, 5) in
  // 37: Short Header Fixed Bit=0 (0x00) rejected
  let s2 = chk_eq(parse_quic(wb1(s1, 0, 0), 10, 1, 1, 8), 37, 2048, 2) in
  // 38: Short Header truncated (dlen=8, total=9 -> missing PN)
  let s3 = chk_eq(parse_quic(wb1(s2, 0, 64), 9, 1, 1, 8), 38, 2048, 1) in
  // 39: Short Header DCID len > 20 rejected
  let s4 = chk_eq(parse_quic(wb1(s3, 0, 64), 30, 1, 1, 21), 39, 2048, 3) in
  // 40: direct 1B varint max (63)
  let s5 = chk_eq3(decode_varint(wb1(reset_out(s4), 0, 63), 0, 1), 40, 2060, 1, 2057, 1, 2058, 63) in
  // 41: direct 4B varint non-minimal (0x80,0,0x3F,0xFF = 16383) rejected
  let s6 = chk_eq(decode_varint(wb4(reset_out(s5), 0, 128, 0, 63, 255), 0, 4), 41, 2048, 6) in
  // 42: direct 8B varint truncated (7B) rejected
  chk_eq(decode_varint(wb8(reset_out(s6), 0, 192, 0, 0, 0, 0, 0, 0, 0), 0, 7), 42, 2048, 1);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1364543811);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c36_c42(run_c28_c35(run_c16_c27(run_c1_c15(zero_range(s, 7936, 50))))), 0));
