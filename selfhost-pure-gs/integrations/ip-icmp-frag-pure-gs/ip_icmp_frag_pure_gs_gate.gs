// ip_icmp_frag_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc RFC 791 IPv4 / RFC 8200 IPv6
// header validator (RFC 1071 checksum, ext-hdr chain guard), fragment guard
// (Ping-of-Death, Teardrop/overlap, tiny non-final fragment), and
// RFC 792/4443 ICMPv4/ICMPv6 policy gate (40/40 self-verifying checks).
// Strict linear `s:ints`: no recursion, no linear binding reuse.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..127]      : packet bytes (1 byte per cell)
//   s[256..287]    : fragment tracker table (8 entries x 2 ints: start, end)
//   s[1024..1047]  : state registers
//   s[7936..7943]  : Summary tuple (overall_ok, passed, total, last_fail,
//                    ip_ok, icmp_ok, abi_ver, magic)
//                    abi_ver = 1, magic = 1229997639 (0x49504647 "IPFG")
//   s[7944..7983]  : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;
fn u16be(s:ints, i:int) -> int = (b(s, i) << 8) | b(s, i + 1);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 128), 256, 32), 1024, 24);

// ---------------------------------------------------------------------------
// 1. RFC 1071 Internet Checksum over s[0..len)
// ---------------------------------------------------------------------------
fn fold16(x:int) -> int =
  let a = (x & 65535) + (x >> 16) in
  (a & 65535) + (a >> 16);

fn cksum_step(s:ints, i:int, len:int) -> ints =
  let off = i * 2 in
  let word = (off + 1 < len) ? u16be(s, off) : (b(s, off) << 8) in
  w(s, 1028, r(s, 1028) + word);

fn verify_cksum(s:ints, len:int) -> ints =
  let words = (len + 1) / 2 in
  let s1 = iterate(cksum_step, words, w(s, 1028, 0), len) in
  let folded = fold16(r(s1, 1028)) in
  folded == 65535 ? s1 : set_err(s1, 5);

// ---------------------------------------------------------------------------
// 2. IPv4 header validation (RFC 791)
// ---------------------------------------------------------------------------
fn eval_ipv4(s:ints, pkt_len:int) -> ints =
  let s1 = w(s, 1025, 0) in
  let s2 = pkt_len < 20 ? set_err(s1, 3) : s1 in
  let ver = (b(s2, 0) >> 4) & 15 in
  let ihl = b(s2, 0) & 15 in
  let hlen = ihl * 4 in
  let tlen = u16be(s2, 2) in
  let ttl = b(s2, 8) in
  let s3 = (r(s2, 1024) == 0 && ver != 4) ? set_err(s2, 1) : s2 in
  let s4 = (r(s3, 1024) == 0 && ihl < 5) ? set_err(s3, 2) : s3 in
  let s5 = (r(s4, 1024) == 0 && (hlen > tlen || tlen > pkt_len)) ? set_err(s4, 3) : s4 in
  let s6 = (r(s5, 1024) == 0 && ttl == 0) ? set_err(s5, 4) : s5 in
  let s7 = r(s6, 1024) == 0 ? verify_cksum(w(s6, 1034, hlen), hlen) : s6 in
  r(s7, 1024) == 0 ? w(s7, 1025, 1) : s7;

// ---------------------------------------------------------------------------
// 3. IPv6 header + Extension Header chain validation (RFC 8200)
//    Extension header types checked:
//      0  = Hop-by-Hop (bit 1)
//      43 = Routing (bit 2; routing_type == 0 rejected)
//      44 = Fragment (bit 4; fixed 8 B)
//      60 = Destination Options (bit 8)
//      6/17/58/59 = terminal upper-layer protocol
// ---------------------------------------------------------------------------
fn ext_bit(nh:int) -> int =
  nh == 0 ? 1 : nh == 43 ? 2 : nh == 44 ? 4 : nh == 60 ? 8 : 0;

fn is_upper_proto(nh:int) -> int =
  (nh == 6 || nh == 17 || nh == 58 || nh == 59) ? 1 : 0;

fn ext_step(s:ints, i:int, pkt_len:int) -> ints =
  let nh = r(s, 1032) in
  let off = r(s, 1031) in
  (r(s, 1024) != 0 || is_upper_proto(nh) == 1) ? s :
  let bit = ext_bit(nh) in
  let seen = r(s, 1030) in
  let s1 = (bit != 0 && (seen & bit) != 0) ? set_err(s, 8) : s in
  let s2 = (r(s1, 1024) == 0 && r(s1, 1029) >= 6) ? set_err(s1, 6) : s1 in
  let s3 = (r(s2, 1024) == 0 && off + 2 > pkt_len) ? set_err(s2, 3) : s2 in
  let next_nh = b(s3, off) in
  let eh_len = (nh == 44) ? 8 : ((b(s3, off + 1) + 1) * 8) in
  let s4 = (r(s3, 1024) == 0 && nh == 43 && b(s3, off + 2) == 0) ? set_err(s3, 7) : s3 in
  let s5 = (r(s4, 1024) == 0 && off + eh_len > pkt_len) ? set_err(s4, 3) : s4 in
  r(s5, 1024) == 0
    ? w(w(w(w(s5, 1030, seen | bit), 1029, r(s5, 1029) + 1), 1031, off + eh_len), 1032, next_nh)
    : s5;

fn eval_ipv6(s:ints, pkt_len:int) -> ints =
  let s1 = w(w(w(w(s, 1025, 0), 1029, 0), 1030, 0), 1031, 40) in
  let s2 = pkt_len < 40 ? set_err(s1, 3) : s1 in
  let ver = (b(s2, 0) >> 4) & 15 in
  let plen = u16be(s2, 4) in
  let nh = b(s2, 6) in
  let hlim = b(s2, 7) in
  let s3 = (r(s2, 1024) == 0 && ver != 6) ? set_err(s2, 1) : s2 in
  let s4 = (r(s3, 1024) == 0 && 40 + plen != pkt_len) ? set_err(s3, 3) : s3 in
  let s5 = (r(s4, 1024) == 0 && hlim == 0) ? set_err(s4, 4) : s4 in
  let s6 = r(s5, 1024) == 0 ? iterate(ext_step, 8, w(s5, 1032, nh), pkt_len) : s5 in
  r(s6, 1024) == 0 ? w(s6, 1025, 1) : s6;

// ---------------------------------------------------------------------------
// 4. Fragment guard: Ping-of-Death, Teardrop/Overlap, Tiny non-final fragment
//    frag_off in bytes, frag_len in bytes, mf = 0|1
// ---------------------------------------------------------------------------
fn frag_chk_step(s:ints, i:int, pair:int) -> ints =
  let n = r(s, 1026) in
  let ns = (pair >> 16) & 65535 in
  let ne = pair & 65535 in
  i >= n ? s :
  let es = r(s, 256 + i * 2) in
  let ee = r(s, 256 + i * 2 + 1) in
  (ns < ee && ne > es) ? w(s, 1033, 1) : s;

fn add_frag(s:ints, frag_off:int, frag_len:int, mf:int) -> ints =
  let s1 = (frag_off < 0 || frag_len <= 0 || frag_off + frag_len > 65535) ? set_err(s, 9) : s in
  let s2 = (r(s1, 1024) == 0 && mf == 1 && (frag_len < 8 || (frag_len & 7) != 0)) ? set_err(s1, 11) : s1 in
  let pair = (frag_off << 16) | ((frag_off + frag_len) & 65535) in
  let s3 = r(s2, 1024) == 0 ? iterate(frag_chk_step, 8, w(s2, 1033, 0), pair) : s2 in
  let s4 = (r(s3, 1024) == 0 && r(s3, 1033) == 1) ? set_err(s3, 10) : s3 in
  let idx = r(s4, 1026) in
  (r(s4, 1024) == 0 && idx < 8)
    ? w(w(w(s4, 256 + idx * 2, frag_off), 256 + idx * 2 + 1, frag_off + frag_len), 1026, idx + 1)
    : s4;

// ---------------------------------------------------------------------------
// 5. ICMPv4 (RFC 792) / ICMPv6 (RFC 4443) guard
// ---------------------------------------------------------------------------
fn icmpv4_allowed(t:int, c:int) -> int =
  (t == 8 && c == 0) ? 1 :
  (t == 0 && c == 0) ? 1 :
  (t == 3 && c <= 4) ? 1 :
  (t == 11 && c <= 1) ? 1 : 0;

fn icmpv6_allowed(t:int, c:int) -> int =
  (t == 128 && c == 0) ? 1 :
  (t == 129 && c == 0) ? 1 :
  (t == 1 && c <= 4) ? 1 :
  (t == 2 && c == 0) ? 1 :
  (t == 3 && c <= 1) ? 1 : 0;

fn eval_icmp(s:ints, is_v6:int, len:int, rate:int, max_rate:int) -> ints =
  let s1 = w(s, 1027, 0) in
  let s2 = (len < 8 || len > 1500) ? set_err(s1, 13) : s1 in
  let s3 = (r(s2, 1024) == 0 && rate > max_rate) ? set_err(s2, 14) : s2 in
  let t = b(s3, 0) in
  let c = b(s3, 1) in
  let ok_tc = is_v6 == 1 ? icmpv6_allowed(t, c) : icmpv4_allowed(t, c) in
  let s4 = (r(s3, 1024) == 0 && ok_tc == 0) ? set_err(s3, 12) : s3 in
  let s5 = r(s4, 1024) == 0 ? verify_cksum(s4, len) : s4 in
  r(s5, 1024) == 0 ? w(s5, 1027, 1) : s5;

// ---------------------------------------------------------------------------
// Test packet builders
// ---------------------------------------------------------------------------
fn put4(s:ints, o:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, o, c0), o + 1, c1), o + 2, c2), o + 3, c3);

// Valid RFC 791 IPv4 header (20 bytes, total_len=20, recomputed checksum)
// 45 00 00 14 1c 46 40 00 40 06 b2 0e ac 10 0a 63 ac 10 0a 0c
// Check: 0x4500+0x0014+0x1c46+0x4000+0x4006+0xac10+0x0a63+0xac10+0x0a0c = 0x24def -> 0x4df1 -> ~0x4df1 = 0xb20e
fn put_ipv4_ok(s:ints) -> ints =
  put4(put4(put4(put4(put4(s,
    0,  69, 0,   0,  20),
    4,  28, 70,  64, 0),
    8,  64, 6,   178, 14),
    12, 172, 16, 10, 99),
    16, 172, 16, 10, 12);

// Valid IPv6 header (40 bytes, payload_len=0, NH=59 No Next Header, hlim=64)
fn put_ipv6_ok(s:ints) -> ints =
  w(w(w(w(s, 0, 96), 5, 0), 6, 59), 7, 64);

// IPv6 with 1 valid Hop-by-Hop ext header (48 bytes total, payload_len=8, NH=0 -> NH=6, len=0->8B)
fn put_ipv6_hbh(s:ints) -> ints =
  w(w(w(w(w(w(s, 0, 96), 5, 8), 6, 0), 7, 64), 40, 6), 41, 0);

// IPv6 with Routing Header Type 0 (48 bytes total, NH=43 -> NH=6, type=0)
fn put_ipv6_rh0(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 0, 96), 5, 8), 6, 43), 7, 64), 40, 6), 41, 0), 42, 0);

// IPv6 ext header loop: Hop-by-Hop -> Hop-by-Hop (56 bytes total)
fn put_ipv6_loop(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 0, 96), 5, 16), 6, 0), 7, 64), 40, 0), 41, 0), 48, 0), 49, 0);

// IPv6 chain > 6: 7 x Routing(type=2) headers (96 bytes total, payload_len=56)
fn put_ipv6_long_chain(s:ints) -> ints =
  let s0 = w(w(w(w(s, 0, 96), 5, 56), 6, 43), 7, 64) in
  let s1 = w(w(w(s0, 40, 43), 41, 0), 42, 2) in
  let s2 = w(w(w(s1, 48, 43), 49, 0), 50, 2) in
  let s3 = w(w(w(s2, 56, 43), 57, 0), 58, 2) in
  let s4 = w(w(w(s3, 64, 43), 65, 0), 66, 2) in
  let s5 = w(w(w(s4, 72, 43), 73, 0), 74, 2) in
  let s6 = w(w(w(s5, 80, 43), 81, 0), 82, 2) in
  w(w(w(s6, 88, 6), 89, 0), 90, 2);

// ICMPv4 Echo Request (8 B): 08 00 f7 fc 00 01 00 02
fn put_icmpv4_ok(s:ints) -> ints =
  put4(put4(s, 0, 8, 0, 247, 252), 4, 0, 1, 0, 2);

// ICMPv6 Echo Request (8 B): 80 00 7f fc 00 01 00 02
fn put_icmpv6_ok(s:ints) -> ints =
  put4(put4(s, 0, 128, 0, 127, 252), 4, 0, 1, 0, 2);

fn chk(s:ints, num:int, slot:int, expect:int) -> ints =
  w(s, 7943 + num, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1..10: IPv4 RFC 791 & RFC 1071 checksum
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  let s1  = chk(eval_ipv4(put_ipv4_ok(reset_state(s)), 20), 1, 1025, 1) in
  let s2  = chk(eval_ipv4(reset_state(s1), 19), 2, 1024, 3) in
  let s3  = chk(eval_ipv4(w(put_ipv4_ok(reset_state(s2)), 0, 101), 20), 3, 1024, 1) in
  let s4  = chk(eval_ipv4(w(put_ipv4_ok(reset_state(s3)), 0, 68), 20), 4, 1024, 2) in
  let s5  = chk(eval_ipv4(w(put_ipv4_ok(reset_state(s4)), 3, 25), 20), 5, 1024, 3) in
  let s6  = chk(eval_ipv4(w(put_ipv4_ok(reset_state(s5)), 8, 0), 20), 6, 1024, 4) in
  let s7  = chk(eval_ipv4(w(put_ipv4_ok(reset_state(s6)), 10, 179), 20), 7, 1024, 5) in
  let s8  = chk(eval_ipv4(w(put_ipv4_ok(reset_state(s7)), 3, 16), 20), 8, 1024, 3) in
  let s9  = chk(eval_ipv4(put_ipv4_ok(reset_state(s8)), 60), 9, 1025, 1) in
  chk(eval_ipv4(put_ipv4_ok(reset_state(s9)), 20), 10, 1034, 20);

// ---------------------------------------------------------------------------
// Checks 11..20: IPv6 RFC 8200 & Extension Header chain guards
// ---------------------------------------------------------------------------
fn run_c11_c20(s:ints) -> ints =
  let s11 = chk(eval_ipv6(put_ipv6_ok(reset_state(s)), 40), 11, 1025, 1) in
  let s12 = chk(eval_ipv6(reset_state(s11), 39), 12, 1024, 3) in
  let s13 = chk(eval_ipv6(w(put_ipv6_ok(reset_state(s12)), 0, 64), 40), 13, 1024, 1) in
  let s14 = chk(eval_ipv6(w(put_ipv6_ok(reset_state(s13)), 5, 10), 40), 14, 1024, 3) in
  let s15 = chk(eval_ipv6(w(put_ipv6_ok(reset_state(s14)), 7, 0), 40), 15, 1024, 4) in
  let s16 = chk(eval_ipv6(put_ipv6_hbh(reset_state(s15)), 48), 16, 1025, 1) in
  let s17 = chk(eval_ipv6(put_ipv6_rh0(reset_state(s16)), 48), 17, 1024, 7) in
  let s18 = chk(eval_ipv6(put_ipv6_loop(reset_state(s17)), 56), 18, 1024, 8) in
  let s19 = chk(eval_ipv6(w(put_ipv6_hbh(reset_state(s18)), 41, 4), 48), 19, 1024, 3) in
  chk(eval_ipv6(put_ipv6_long_chain(reset_state(s19)), 96), 20, 1024, 8);

// ---------------------------------------------------------------------------
// Checks 21..30: Fragment guards (Ping-of-Death, Teardrop, Tiny fragment)
// ---------------------------------------------------------------------------
fn run_c21_c30(s:ints) -> ints =
  let s21 = chk(add_frag(reset_state(s), 0, 16, 1), 21, 1024, 0) in
  let s22 = chk(add_frag(s21, 16, 16, 0), 22, 1024, 0) in
  let s23 = chk(add_frag(reset_state(s22), 65520, 24, 0), 23, 1024, 9) in
  let s24 = chk(add_frag(add_frag(reset_state(s23), 0, 24, 1), 16, 16, 0), 24, 1024, 10) in
  let s25 = chk(add_frag(add_frag(reset_state(s24), 0, 16, 1), 0, 16, 1), 25, 1024, 10) in
  let s26 = chk(add_frag(reset_state(s25), 0, 4, 1), 26, 1024, 11) in
  let s27 = chk(add_frag(reset_state(s26), 0, 12, 1), 27, 1024, 11) in
  let s28 = chk(add_frag(reset_state(s27), 16, 3, 0), 28, 1024, 0) in
  let s29 = chk(add_frag(reset_state(s28), 65528, 7, 0), 29, 1024, 0) in
  chk(add_frag(reset_state(s29), 0, 0, 0), 30, 1024, 9);

// ---------------------------------------------------------------------------
// Checks 31..40: ICMPv4 / ICMPv6 checksum, allowlist, bounds, rate limit
// ---------------------------------------------------------------------------
fn run_c31_c40(s:ints) -> ints =
  let s31 = chk(eval_icmp(put_icmpv4_ok(reset_state(s)), 0, 8, 1, 10), 31, 1027, 1) in
  let s32 = chk(eval_icmp(w(put_icmpv4_ok(reset_state(s31)), 2, 0), 0, 8, 1, 10), 32, 1024, 5) in
  let s33 = chk(eval_icmp(w(put_icmpv4_ok(reset_state(s32)), 0, 13), 0, 8, 1, 10), 33, 1024, 12) in
  let s34 = chk(eval_icmp(put_icmpv4_ok(reset_state(s33)), 0, 6, 1, 10), 34, 1024, 13) in
  let s35 = chk(eval_icmp(put_icmpv4_ok(reset_state(s34)), 0, 1501, 1, 10), 35, 1024, 13) in
  let s36 = chk(eval_icmp(put_icmpv4_ok(reset_state(s35)), 0, 8, 11, 10), 36, 1024, 14) in
  let s37 = chk(eval_icmp(put_icmpv6_ok(reset_state(s36)), 1, 8, 5, 10), 37, 1027, 1) in
  let s38 = chk(eval_icmp(w(put_icmpv6_ok(reset_state(s37)), 2, 0), 1, 8, 5, 10), 38, 1024, 5) in
  let s39 = chk(eval_icmp(w(put_icmpv6_ok(reset_state(s38)), 0, 134), 1, 8, 5, 10), 39, 1024, 12) in
  chk(eval_icmp(put_icmpv6_ok(reset_state(s39)), 1, 8, 20, 10), 40, 1024, 14);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1229997639);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c21_c30(run_c11_c20(run_c1_c10(zero_range(s, 7936, 48))))), 0));
