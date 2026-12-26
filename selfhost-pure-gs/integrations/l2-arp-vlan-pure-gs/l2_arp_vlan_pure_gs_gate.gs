// Standalone Pure-GS Zero-Libc Ethernet II / 802.1Q / 802.1ad (QinQ) & RFC 826 ARP Guard Gate
// Subsystem: selfhost-pure-gs/integrations/l2-arp-vlan-pure-gs/l2_arp_vlan_pure_gs_gate.{gs,elf}
// Compiler: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..127]     : Input Ethernet frame bytes (1 byte per i32 word, masked & 255)
//   s[512..541]   : Static IP-to-MAC binding table (3 entries x 10 words: 4B IP + 6B MAC)
//   s[1024..1045] : Metadata & error codes
//     1024 = err_code (0=OK, 1=TRUNCATED, 2=BAD_ETHERTYPE, 3=VID_RESERVED_4095,
//                      4=VLAN_TOO_DEEP, 5=QINQ_OUTER_NOT_88A8, 6=BAD_ARP_HDR,
//                      7=BAD_ARP_OPER, 8=BOGON_SRC_MAC, 9=DAI_MAC_MISMATCH,
//                      10=BOGON_SPA_TPA, 11=STATIC_BIND_FAIL, 12=VID_ZERO_STRICT)
//     1025 = eth_type, 1026 = vlan_count, 1027 = outer_tpid
//     1028 = outer_pcp, 1029 = outer_dei, 1030 = outer_vid
//     1031 = inner_pcp, 1032 = inner_dei, 1033 = inner_vid
//     1034 = l3_offset, 1035 = arp_oper, 1036 = arp_is_gratuitous
//     1037 = dai_ok, 1038 = bind_count
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, l2_ok, arp_ok, abi_ver, magic)
//     magic = 1278365264 (0x4C324150 "L2AP"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn u16be(s:ints, i:int) -> int = (b(s, i) * 256) + b(s, i + 1);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 80), 512, 32), 1024, 24);

fn is_valid_l3_eth(et:int) -> int =
  (et == 2048 || et == 2054 || et == 34525) ? 1 : 0;

fn is_vlan_tpid(et:int) -> int =
  (et == 33024 || et == 34984) ? 1 : 0;

fn is_bogon_mac(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let all_zero = (b0 == 0 && b(s, off+1) == 0 && b(s, off+2) == 0 &&
                  b(s, off+3) == 0 && b(s, off+4) == 0 && b(s, off+5) == 0) ? 1 : 0 in
  let is_mcast = (b0 & 1) == 1 ? 1 : 0 in
  (all_zero == 1 || is_mcast == 1) ? 1 : 0;

fn mac_eq(s:ints, off1:int, off2:int) -> int =
  (b(s, off1) == b(s, off2) && b(s, off1+1) == b(s, off2+1) &&
   b(s, off1+2) == b(s, off2+2) && b(s, off1+3) == b(s, off2+3) &&
   b(s, off1+4) == b(s, off2+4) && b(s, off1+5) == b(s, off2+5)) ? 1 : 0;

fn ip4_eq(s:ints, off1:int, off2:int) -> int =
  (b(s, off1) == b(s, off2) && b(s, off1+1) == b(s, off2+1) &&
   b(s, off1+2) == b(s, off2+2) && b(s, off1+3) == b(s, off2+3)) ? 1 : 0;

fn is_bogon_ip4(s:ints, off:int) -> int =
  let a0 = b(s, off) in
  let a1 = b(s, off+1) in
  let a2 = b(s, off+2) in
  let a3 = b(s, off+3) in
  ((a0 == 0 && a1 == 0 && a2 == 0 && a3 == 0) ||
   a0 == 127 ||
   (a0 == 255 && a1 == 255 && a2 == 255 && a3 == 255)) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. Ethernet II / 802.1Q / 802.1ad (QinQ) Parser & Security Guard
// ---------------------------------------------------------------------------
fn parse_vlan_inner(s:ints, len:int, outer_tpid:int, strict_vid0:int) -> ints =
  len < 22 ? set_err(s, 1) :
  let tci = u16be(s, 18) in
  let pcp = (tci / 8192) & 7 in
  let dei = (tci / 4096) & 1 in
  let vid = tci & 4095 in
  let inner_et = u16be(s, 20) in
  let s1 = w(w(w(w(w(s, 1026, 2), 1031, pcp), 1032, dei), 1033, vid), 1034, 22) in
  outer_tpid != 34984 ? set_err(s1, 5) :
  vid == 4095 ? set_err(s1, 3) :
  (strict_vid0 == 1 && vid == 0) ? set_err(s1, 12) :
  is_vlan_tpid(inner_et) == 1 ? set_err(s1, 4) :
  is_valid_l3_eth(inner_et) == 0 ? set_err(s1, 2) :
  w(s1, 1025, inner_et);

fn parse_vlan_outer(s:ints, len:int, tpid:int, strict_vid0:int) -> ints =
  len < 18 ? set_err(s, 1) :
  let tci = u16be(s, 14) in
  let pcp = (tci / 8192) & 7 in
  let dei = (tci / 4096) & 1 in
  let vid = tci & 4095 in
  let next_et = u16be(s, 16) in
  let s1 = w(w(w(w(w(w(s, 1026, 1), 1027, tpid), 1028, pcp), 1029, dei), 1030, vid), 1034, 18) in
  vid == 4095 ? set_err(s1, 3) :
  (strict_vid0 == 1 && vid == 0) ? set_err(s1, 12) :
  is_vlan_tpid(next_et) == 1 ? parse_vlan_inner(s1, len, tpid, strict_vid0) :
  is_valid_l3_eth(next_et) == 0 ? set_err(s1, 2) :
  w(s1, 1025, next_et);

fn l2_parse(s:ints, len:int, strict_vid0:int) -> ints =
  len < 14 ? set_err(s, 1) :
  is_bogon_mac(s, 6) == 1 ? set_err(s, 8) :
  let et = u16be(s, 12) in
  is_vlan_tpid(et) == 1 ? parse_vlan_outer(s, len, et, strict_vid0) :
  is_valid_l3_eth(et) == 0 ? set_err(s, 2) :
  w(w(w(s, 1025, et), 1026, 0), 1034, 14);

// ---------------------------------------------------------------------------
// 2. RFC 826 ARP Parser, DAI & Static IP-to-MAC Binding Check
// ---------------------------------------------------------------------------
fn dai_bind_step(s:ints, i:int, arp_off:int) -> ints =
  let entry = 512 + (i * 10) in
  i >= r(s, 1038) ? s :
  (ip4_eq(s, entry, arp_off + 14) == 1 && mac_eq(s, entry + 4, arp_off + 8) == 1) ?
    w(s, 1037, 1) : s;

fn arp_check_binding(s:ints, arp_off:int) -> ints =
  let s1 = iterate(dai_bind_step, 3, w(s, 1037, 0), arp_off) in
  r(s1, 1037) == 1 ? s1 : set_err(s1, 11);

fn arp_parse(s:ints, len:int, strict_bogon:int, check_bind:int) -> ints =
  let s1 = l2_parse(s, len, 1) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1025) != 2054 ? set_err(s1, 2) :
  let off = r(s1, 1034) in
  (off + 28 > len) ? set_err(s1, 1) :
  let htype = u16be(s1, off) in
  let ptype = u16be(s1, off + 2) in
  let hlen = b(s1, off + 4) in
  let plen = b(s1, off + 5) in
  let oper = u16be(s1, off + 6) in
  let s2 = w(s1, 1035, oper) in
  (htype != 1 || ptype != 2048 || hlen != 6 || plen != 4) ? set_err(s2, 6) :
  (oper != 1 && oper != 2) ? set_err(s2, 7) :
  is_bogon_mac(s2, off + 8) == 1 ? set_err(s2, 8) :
  mac_eq(s2, 6, off + 8) == 0 ? set_err(s2, 9) :
  (strict_bogon == 1 && (is_bogon_ip4(s2, off + 14) == 1 || is_bogon_ip4(s2, off + 24) == 1)) ?
    set_err(s2, 10) :
  let grat = ip4_eq(s2, off + 14, off + 24) in
  let s3 = w(s2, 1036, grat) in
  check_bind == 1 ? arp_check_binding(s3, off) : s3;

// ---------------------------------------------------------------------------
// Buffer writers & check helpers
// ---------------------------------------------------------------------------
fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v);
fn wb4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b1), i+2, c), i+3, d);

fn chk_eq(s:ints, id:int, slot:int, want:int) -> ints =
  w(s, 7943 + id, r(s, slot) == want ? 1 : 0);

fn chk_eq2(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2) ? 1 : 0);

fn chk_eq3(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int, sl3:int, w3:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2 && r(s, sl3) == w3) ? 1 : 0);

// Valid Ethernet II header: dst=ff:ff:ff:ff:ff:ff, src=02:00:00:00:00:01, et=hi,lo
fn put_eth(s:ints, et_hi:int, et_lo:int) -> ints =
  let s1 = wb4(wb4(reset_state(s), 0, 255, 255, 255, 255), 4, 255, 255, 2, 0) in
  wb4(wb1(wb1(s1, 8, 0), 9, 0), 10, 0, 1, et_hi, et_lo);

// Valid ARP payload at offset `off` with src_mac=02:00:00:00:00:01, spa=10.0.0.1, tpa=10.0.0.2
fn put_arp_body(s:ints, off:int, oper:int) -> ints =
  let s1 = wb4(wb4(s, off, 0, 1, 8, 0), off+4, 6, 4, 0, oper) in
  let s2 = wb4(wb4(s1, off+8, 2, 0, 0, 0), off+12, 0, 1, 10, 0) in
  let s3 = wb4(wb4(s2, off+16, 0, 1, 0, 0), off+20, 0, 0, 0, 0) in
  wb4(s3, off+24, 10, 0, 0, 2);

fn put_std_arp(s:ints, oper:int) -> ints =
  put_arp_body(put_eth(s, 8, 6), 14, oper);

// Put static binding 10.0.0.1 -> 02:00:00:00:00:01 at entry 0
fn put_static_bind(s:ints) -> ints =
  w(wb4(wb4(wb1(wb1(s, 520, 0), 521, 1), 512, 10, 0, 0, 1), 516, 2, 0, 0, 0), 1038, 1);

// ---------------------------------------------------------------------------
// Checks 1..18: Ethernet II / 802.1Q / 802.1ad (QinQ)
// ---------------------------------------------------------------------------
fn run_c1_c18(s:ints) -> ints =
  // 1: untagged IPv4 (0x0800)
  let s1 = chk_eq3(l2_parse(put_eth(s, 8, 0), 14, 1), 1, 1024, 0, 1025, 2048, 1034, 14) in
  // 2: untagged ARP (0x0806)
  let s2 = chk_eq3(l2_parse(put_eth(s1, 8, 6), 14, 1), 2, 1024, 0, 1025, 2054, 1034, 14) in
  // 3: untagged IPv6 (0x86DD)
  let s3 = chk_eq3(l2_parse(put_eth(s2, 134, 221), 14, 1), 3, 1024, 0, 1025, 34525, 1034, 14) in
  // 4: 802.1Q PCP=5 DEI=1 VID=100 -> TCI = (5*8192)+(1*4096)+100 = 45156 = 0xB064 (176,100)
  let s4 = chk_eq3(l2_parse(wb4(put_eth(s3, 129, 0), 14, 176, 100, 8, 0), 18, 1), 4, 1024, 0, 1026, 1, 1030, 100) in
  // 5: check PCP=5, DEI=1, l3_off=18 from check 4
  let s5 = chk_eq3(s4, 5, 1028, 5, 1029, 1, 1034, 18) in
  // 6: 802.1Q VID=1
  let s6 = chk_eq2(l2_parse(wb4(put_eth(s5, 129, 0), 14, 0, 1, 8, 0), 18, 1), 6, 1024, 0, 1030, 1) in
  // 7: 802.1Q VID=4094 (0x0FFE = 15, 254)
  let s7 = chk_eq2(l2_parse(wb4(put_eth(s6, 129, 0), 14, 15, 254, 8, 0), 18, 1), 7, 1024, 0, 1030, 4094) in
  // 8: QinQ 802.1ad (0x88A8=136,168) VID=200 + 802.1Q VID=100 -> IPv4
  let s8 = chk_eq3(l2_parse(wb4(wb4(put_eth(s7, 136, 168), 14, 0, 200, 129, 0), 18, 0, 100, 8, 0), 22, 1), 8, 1024, 0, 1030, 200, 1033, 100) in
  // 9: truncated untagged len=13
  let s9 = chk_eq(l2_parse(put_eth(s8, 8, 0), 13, 1), 9, 1024, 1) in
  // 10: truncated 802.1Q len=17
  let s10 = chk_eq(l2_parse(wb4(put_eth(s9, 129, 0), 14, 0, 100, 8, 0), 17, 1), 10, 1024, 1) in
  // 11: truncated QinQ len=21
  let s11 = chk_eq(l2_parse(wb4(wb4(put_eth(s10, 136, 168), 14, 0, 200, 129, 0), 18, 0, 100, 8, 0), 21, 1), 11, 1024, 1) in
  // 12: unsupported EtherType 0x1234
  let s12 = chk_eq(l2_parse(put_eth(s11, 18, 52), 14, 1), 12, 1024, 2) in
  // 13: reserved VID=4095 (0x0FFF = 15,255) on 802.1Q
  let s13 = chk_eq(l2_parse(wb4(put_eth(s12, 129, 0), 14, 15, 255, 8, 0), 18, 1), 13, 1024, 3) in
  // 14: reserved VID=4095 on inner QinQ
  let s14 = chk_eq(l2_parse(wb4(wb4(put_eth(s13, 136, 168), 14, 0, 200, 129, 0), 18, 15, 255, 8, 0), 22, 1), 14, 1024, 3) in
  // 15: strict VID=0 reject
  let s15 = chk_eq(l2_parse(wb4(put_eth(s14, 129, 0), 14, 0, 0, 8, 0), 18, 1), 15, 1024, 12) in
  // 16: double 0x8100+0x8100 (outer not 0x88A8) reject
  let s16 = chk_eq(l2_parse(wb4(wb4(put_eth(s15, 129, 0), 14, 0, 10, 129, 0), 18, 0, 20, 8, 0), 22, 1), 16, 1024, 5) in
  // 17: triple VLAN stacking (>2 tags) reject
  let s17 = chk_eq(l2_parse(wb4(wb4(wb4(put_eth(s16, 136, 168), 14, 0, 200, 129, 0), 18, 0, 100, 129, 0), 22, 0, 50, 8, 0), 26, 1), 17, 1024, 4) in
  // 18: broadcast src MAC reject
  chk_eq(l2_parse(wb4(put_eth(s17, 8, 0), 6, 255, 255, 255, 255), 14, 1), 18, 1024, 8);

// ---------------------------------------------------------------------------
// Checks 19..40: Bogon Src MAC & RFC 826 ARP / DAI / Static Binding
// ---------------------------------------------------------------------------
fn run_c19_c40(s:ints) -> ints =
  // 19: multicast src MAC (01:00:...)
  let s1 = chk_eq(l2_parse(wb1(put_eth(s, 8, 0), 6, 1), 14, 1), 19, 1024, 8) in
  // 20: zero src MAC
  let s2 = chk_eq(l2_parse(wb4(wb1(wb1(put_eth(s1, 8, 0), 10, 0), 11, 0), 6, 0, 0, 0, 0), 14, 1), 20, 1024, 8) in
  // 21: valid ARP Request
  let s3 = chk_eq3(arp_parse(put_std_arp(s2, 1), 42, 1, 0), 21, 1024, 0, 1035, 1, 1036, 0) in
  // 22: valid ARP Reply
  let s4 = chk_eq3(arp_parse(put_std_arp(s3, 2), 42, 1, 0), 22, 1024, 0, 1035, 2, 1036, 0) in
  // 23: gratuitous ARP (SPA == TPA == 10.0.0.1)
  let s5 = chk_eq2(arp_parse(wb4(put_std_arp(s4, 1), 38, 10, 0, 0, 1), 42, 1, 0), 23, 1024, 0, 1036, 1) in
  // 24: valid ARP inside 802.1Q VLAN
  let s6 = chk_eq3(arp_parse(put_arp_body(wb4(put_eth(s5, 129, 0), 14, 0, 100, 8, 6), 18, 1), 46, 1, 0), 24, 1024, 0, 1026, 1, 1035, 1) in
  // 25: truncated ARP len=41
  let s7 = chk_eq(arp_parse(put_std_arp(s6, 1), 41, 1, 0), 25, 1024, 1) in
  // 26: bad HTYPE=2
  let s8 = chk_eq(arp_parse(wb1(put_std_arp(s7, 1), 15, 2), 42, 1, 0), 26, 1024, 6) in
  // 27: bad PTYPE=0x86DD
  let s9 = chk_eq(arp_parse(wb1(wb1(put_std_arp(s8, 1), 16, 134), 17, 221), 42, 1, 0), 27, 1024, 6) in
  // 28: bad HLEN=4
  let s10 = chk_eq(arp_parse(wb1(put_std_arp(s9, 1), 18, 4), 42, 1, 0), 28, 1024, 6) in
  // 29: bad PLEN=6
  let s11 = chk_eq(arp_parse(wb1(put_std_arp(s10, 1), 19, 6), 42, 1, 0), 29, 1024, 6) in
  // 30: bad OPER=3
  let s12 = chk_eq(arp_parse(put_std_arp(s11, 3), 42, 1, 0), 30, 1024, 7) in
  // 31: bad OPER=0
  let s13 = chk_eq(arp_parse(put_std_arp(s12, 0), 42, 1, 0), 31, 1024, 7) in
  // 32: DAI mismatch (Eth src MAC != ARP SHA)
  let s14 = chk_eq(arp_parse(wb1(put_std_arp(s13, 1), 27, 9), 42, 1, 0), 32, 1024, 9) in
  // 33: bogon ARP SHA (multicast)
  let s15 = chk_eq(arp_parse(wb1(put_std_arp(s14, 1), 22, 1), 42, 1, 0), 33, 1024, 8) in
  // 34: SPA=0.0.0.0 reject in strict mode
  let s16 = chk_eq(arp_parse(wb4(put_std_arp(s15, 1), 28, 0, 0, 0, 0), 42, 1, 0), 34, 1024, 10) in
  // 35: SPA=127.0.0.1 loopback reject
  let s17 = chk_eq(arp_parse(wb4(put_std_arp(s16, 1), 28, 127, 0, 0, 1), 42, 1, 0), 35, 1024, 10) in
  // 36: SPA=255.255.255.255 reject
  let s18 = chk_eq(arp_parse(wb4(put_std_arp(s17, 1), 28, 255, 255, 255, 255), 42, 1, 0), 36, 1024, 10) in
  // 37: TPA=255.255.255.255 reject
  let s19 = chk_eq(arp_parse(wb4(put_std_arp(s18, 1), 38, 255, 255, 255, 255), 42, 1, 0), 37, 1024, 10) in
  // 38: static IP-to-MAC binding match
  let s20 = chk_eq2(arp_parse(put_static_bind(put_std_arp(s19, 1)), 42, 1, 1), 38, 1024, 0, 1037, 1) in
  // 39: static IP-to-MAC binding mismatch (spoofed MAC 02:00:00:00:00:09)
  let s21 = chk_eq2(arp_parse(wb1(wb1(put_static_bind(put_std_arp(s20, 1)), 11, 9), 27, 9), 42, 1, 1), 39, 1024, 11, 1037, 0) in
  // 40: static IP-to-MAC binding unknown IP (10.0.0.99) fail-closed
  chk_eq2(arp_parse(wb1(put_static_bind(put_std_arp(s21, 1)), 31, 99), 42, 1, 1), 40, 1024, 11, 1037, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1278365264);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c19_c40(run_c1_c18(zero_range(s, 7936, 48))), 0));
