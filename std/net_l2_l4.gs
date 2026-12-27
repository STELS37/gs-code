// std/net_l2_l4.gs — Consolidated domain module (Stage 2 Wave 3: 13 modules merged)
import "std/hdr_status.gs"

// ---- merged from std/eth_hdr.gs ----
// std/eth_hdr.gs — IEEE 802.3 Ethernet II (14-Byte) Frame Header Contract (Pure-GS)
// Validates min frame>=14, EtherType>=0x0600 (1536) or 802.3 length<=1500, rejects gap 1501..1535.

/// [net l2 l4] eth validate hdr. Params: (ethertype, frame_len, src_is_mcast). Returns: int (negative/non-zero signals contract error).
fn eth_validate_hdr(ethertype: int, frame_len: int, src_is_mcast: bool) -> int =
  frame_len < 14 ? gs_hdr_err1() :
  (src_is_mcast ? gs_hdr_err3() :
  (ethertype < 0 || ethertype > 65535 || (ethertype > 1500 && ethertype < 1536) ? gs_hdr_err2() : gs_hdr_ok()));

// ---- merged from std/vlan_8021q_hdr.gs ----
// std/vlan_8021q_hdr.gs — IEEE 802.1Q / 802.1ad VLAN Tag Contract (Pure-GS)
// Validates TPID (0x8100 or 0x88A8), PCP in [0..7], DEI in [0..1], VID in [1..4094] (0=priority, 4095=reserved).

/// [net l2 l4] vlan tpid dot1q. Params: (none). Returns: int (negative/non-zero signals contract error).
fn vlan_tpid_dot1q() -> int = 33024; // 0x8100
/// [net l2 l4] vlan tpid qinq. Params: (none). Returns: int (negative/non-zero signals contract error).
fn vlan_tpid_qinq() -> int = 34984;  // 0x88A8

/// [net l2 l4] vlan validate tag. Params: (tpid, tci). Returns: int (negative/non-zero signals contract error).
fn vlan_validate_tag(tpid: int, tci: int) -> int =
  tpid != vlan_tpid_dot1q() && tpid != vlan_tpid_qinq() ? gs_hdr_err1() :
  (tci < 0 || tci > 65535 ? gs_hdr_err3() :
  ((tci & 4095) < 1 || (tci & 4095) > 4094 ? gs_hdr_err2() : gs_hdr_ok()));

/// [net l2 l4] vlan vid. Params: (tci). Returns: int (negative/non-zero signals contract error).
fn vlan_vid(tci: int) -> int = tci & 4095;
/// [net l2 l4] vlan pcp. Params: (tci). Returns: int (negative/non-zero signals contract error).
fn vlan_pcp(tci: int) -> int = (tci >> 13) & 7;

// ---- merged from std/ipv4_hdr.gs ----
// std/ipv4_hdr.gs — RFC 791 IPv4 Header Framing & Bounds Contract (Pure-GS)
// Validates version==4, IHL in [5..15], total_len >= IHL*4, fits avail buffer.

/// [net l2 l4] ip4 validate hdr. Params: (ver_ihl, total_len, avail). Returns: int (negative/non-zero signals contract error).
fn ip4_validate_hdr(ver_ihl: int, total_len: int, avail: int) -> int =
  ((ver_ihl >> 4) & 15) != 4 ? gs_hdr_err1() :
  ((ver_ihl & 15) < 5 || (ver_ihl & 15) > 15 ? gs_hdr_err2() :
  (total_len < (ver_ihl & 15) * 4 ? gs_hdr_err3() :
  (avail < total_len ? gs_hdr_err4() : gs_hdr_ok())));

/// [net l2 l4] ip4 hdr bytes. Params: (ver_ihl). Returns: int (negative/non-zero signals contract error).
fn ip4_hdr_bytes(ver_ihl: int) -> int = (ver_ihl & 15) * 4;

// ---- merged from std/cidr_v6_match.gs ----
// std/cidr_v6_match.gs — IPv6 CIDR Prefix Bounds & Hi/Lo 64-Bit Containment Contract (Pure-GS)
// Zero-heap prefix matcher over split (hi, lo) u64 halves with strict prefix_len in [0..128].

/// [net l2 l4] cidr6 validate prefix. Params: (plen). Returns: int (negative/non-zero signals contract error).
fn cidr6_validate_prefix(plen: int) -> int =
  plen < 0 || plen > 128 ? gs_hdr_err1() : gs_hdr_ok();

/// [net l2 l4] cidr6 contains u64. Params: (net_hi, net_lo, addr_hi, addr_lo, plen). Returns: int (negative/non-zero signals contract error).
fn cidr6_contains_u64(net_hi: int, net_lo: int, addr_hi: int, addr_lo: int, plen: int) -> int =
  plen < 0 || plen > 128 ? gs_hdr_err1() :
  (plen == 0 ? 1 :
  (plen == 64 ? (net_hi == addr_hi ? 1 : 0) :
  (plen == 128 ? ((net_hi == addr_hi && net_lo == addr_lo) ? 1 : 0) :
  (plen < 64 ? (((net_hi >> (64 - plen)) == (addr_hi >> (64 - plen))) ? 1 : 0) :
   ((net_hi == addr_hi && ((net_lo >> (128 - plen)) == (addr_lo >> (128 - plen)))) ? 1 : 0)))));

// ---- merged from std/icmpv4_hdr.gs ----
// std/icmpv4_hdr.gs — RFC 792 ICMPv4 Header Framing Contract (Pure-GS)
// Validates min_len>=8, echo req/rep (8/0) code==0, dest-unreach frag-needed (3/4) MTU bounds.

/// [net l2 l4] icmp4 validate hdr. Params: (itype, code, pkt_len, mtu). Returns: int (negative/non-zero signals contract error).
fn icmp4_validate_hdr(itype: int, code: int, pkt_len: int, mtu: int) -> int =
  pkt_len < gs_c_8() ? gs_hdr_err1() :
  ((itype == 0 || itype == 8) && code != 0 ? gs_hdr_err2() :
  (itype == 3 && code == 4 && (mtu < 68 || mtu > 65535) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/icmpv6_header.gs ----
// std/icmpv6_header.gs — RFC 4443 / RFC 4861 ICMPv6 & NDP Header Contract (Pure-GS)
// Validates min_len>=4, Packet Too Big MTU>=1280, and NDP (types 133..137) hop_limit==255.

/// [net l2 l4] icmp6 min ipv6 mtu. Params: (none). Returns: int (negative/non-zero signals contract error).
fn icmp6_min_ipv6_mtu() -> int = 1280;

/// [net l2 l4] icmp6 is ndp. Params: (itype). Returns: bool (negative/non-zero signals contract error).
fn icmp6_is_ndp(itype: int) -> bool = itype >= 133 && itype <= 137;

/// [net l2 l4] icmp6 validate header. Params: (itype, code, pkt_len, hop_limit, mtu). Returns: int (negative/non-zero signals contract error).
fn icmp6_validate_header(itype: int, code: int, pkt_len: int, hop_limit: int, mtu: int) -> int =
  pkt_len < gs_c_4() ? gs_hdr_err1() :
  (code < 0 || code > 255 ? gs_hdr_err4() :
  (icmp6_is_ndp(itype) && (hop_limit != 255 || code != 0) ? gs_hdr_err3() :
  (itype == 2 && mtu < icmp6_min_ipv6_mtu() ? gs_hdr_err2() :
  ((itype == 128 || itype == 129) && code != 0 ? gs_hdr_err4() : gs_hdr_ok()))));

// ---- merged from std/igmp_hdr.gs ----
// std/igmp_hdr.gs — RFC 2236/3376 IGMPv2/v3 Header Contract (Pure-GS)
// Validates message type (0x11 Query, 0x12 v1R, 0x16 v2R, 0x17 Leave, 0x22 v3R)
// and minimum frame length (8 B for v2/query, 12 B for v3 query/report header).

/// [net l2 l4] igmp type valid. Params: (t). Returns: int (negative/non-zero signals contract error).
fn igmp_type_valid(t: int) -> int =
  t == 17 || t == 18 || t == 22 || t == 23 || t == 34 ? 1 : 0;

/// [net l2 l4] igmp validate. Params: (msg_type, max_resp, avail). Returns: int (negative/non-zero signals contract error).
fn igmp_validate(msg_type: int, max_resp: int, avail: int) -> int =
  igmp_type_valid(msg_type) == 0 ? gs_hdr_err2() :
  (avail < (msg_type == 34 ? gs_c_12() : gs_c_8()) ? gs_hdr_err1() :
  (msg_type == 23 && max_resp != 0 ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/dccp_hdr.gs ----
// std/dccp_hdr.gs — RFC 4340 DCCP Header Contract (Pure-GS)
// Validates src/dst ports in 1..65535, data_offset >= 3 (12 B minimum),
// pkt_type in 0..9, and avail >= data_offset * 4.

/// [net l2 l4] dccp validate. Params: (src_port, dst_port, doff, pkt_type, avail). Returns: int (negative/non-zero signals contract error).
fn dccp_validate(src_port: int, dst_port: int, doff: int, pkt_type: int, avail: int) -> int =
  (src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535) ? gs_hdr_err1() :
  (doff < 3 ? gs_hdr_err2() :
  ((pkt_type < 0 || pkt_type > 9) ? gs_hdr_err3() :
  (avail < doff * 4 ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/gre_hdr.gs ----
// std/gre_hdr.gs — RFC 2784/2890 GRE Header Contract (Pure-GS)
// Validates version==0, reserved zero bits (0x0FF8), optional C/K/S fields (4 B each),
// and computes exact header byte length (4..16 B) against available bytes.

/// [net l2 l4] gre hdr len. Params: (flags_ver). Returns: int (negative/non-zero signals contract error).
fn gre_hdr_len(flags_ver: int) -> int =
  gs_c_4() +
  (((flags_ver & 32768) != 0) ? 4 : 0) +
  (((flags_ver & 8192) != 0) ? 4 : 0) +
  (((flags_ver & 4096) != 0) ? 4 : 0);

/// [net l2 l4] gre validate. Params: (flags_ver, proto, avail). Returns: int (negative/non-zero signals contract error).
fn gre_validate(flags_ver: int, proto: int, avail: int) -> int =
  (flags_ver & 7) != 0 ? gs_hdr_err1() :
  ((flags_ver & 4088) != 0 ? gs_hdr_err2() :
  (proto == 0 ? gs_hdr_err4() :
  (avail < gre_hdr_len(flags_ver) ? gs_hdr_err3() : gs_hdr_ok())));

// ---- merged from std/geneve_hdr.gs ----
// std/geneve_hdr.gs — RFC 8926 Geneve Header Contract (Pure-GS)
// Validates version==0 (bits 7..6 of b0), opt_len (bits 5..0, 4-byte words),
// reserved bits zero, non-zero protocol type, and 24-bit VNI.

/// [net l2 l4] geneve hdr len. Params: (ver_opt). Returns: int (negative/non-zero signals contract error).
fn geneve_hdr_len(ver_opt: int) -> int =
  gs_c_8() + ((ver_opt & 63) * 4);

/// [net l2 l4] geneve validate. Params: (ver_opt, flags, proto, vni, rsv2, avail). Returns: int (negative/non-zero signals contract error).
fn geneve_validate(ver_opt: int, flags: int, proto: int, vni: int, rsv2: int, avail: int) -> int =
  ((ver_opt >> 6) & 3) != 0 ? gs_hdr_err1() :
  (((flags & 63) != 0 || rsv2 != 0) ? gs_hdr_err2() :
  (proto <= 0 || proto > 65535 ? gs_hdr_err3() :
  (vni < 0 || vni > 16777215 ? gs_hdr_err4() :
  (avail < geneve_hdr_len(ver_opt) ? gs_hdr_err5() : gs_hdr_ok()))));

// ---- merged from std/vxlan_hdr.gs ----
// std/vxlan_hdr.gs — RFC 7348 VXLAN 8-Byte Header Contract (Pure-GS)
// Validates length >= 8 B, I-flag (0x08) set, reserved bits zero, and 24-bit VNI.

/// [net l2 l4] vxlan validate. Params: (flags, rsv1, vni, rsv2, avail). Returns: int (negative/non-zero signals contract error).
fn vxlan_validate(flags: int, rsv1: int, vni: int, rsv2: int, avail: int) -> int =
  avail < gs_c_8() ? gs_hdr_err1() :
  (flags != 8 ? gs_hdr_err2() :
  ((rsv1 != 0 || rsv2 != 0) ? gs_hdr_err3() :
  ((vni < 0 || vni > 16777215) ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/gtpv1_hdr.gs ----
// std/gtpv1_hdr.gs — 3GPP TS 29.281 GTPv1-U Header Contract (Pure-GS)
// Validates version==1 (bits 7..5), PT==1 (bit 4), optional E/S/PN fields (+4 B if any set),
// and total header length against available bytes.

/// [net l2 l4] gtpv1 hdr len. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn gtpv1_hdr_len(flags: int) -> int =
  (flags & 7) != 0 ? gs_c_12() : gs_c_8();

/// [net l2 l4] gtpv1 validate. Params: (flags, msg_type, payload_len, avail). Returns: int (negative/non-zero signals contract error).
fn gtpv1_validate(flags: int, msg_type: int, payload_len: int, avail: int) -> int =
  ((flags >> 5) & 7) != 1 ? gs_hdr_err1() :
  (((flags >> 4) & 1) != 1 ? gs_hdr_err2() :
  (msg_type <= 0 || msg_type > 255 ? gs_hdr_err4() :
  (payload_len < 0 || avail < gtpv1_hdr_len(flags) + payload_len ? gs_hdr_err3() : gs_hdr_ok())));

// ---- merged from std/l2tp_hdr.gs ----
// std/l2tp_hdr.gs — RFC 2661 L2TPv2 Header Contract (Pure-GS)
// Validates version==2 (bits 3..0), reserved bits (0x34F0) == 0,
// computes minimum header length (6 B data, +2 B L-bit, +4 B S-bit, +2 B O-bit, +6 B control).

/// [net l2 l4] l2tp min len. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn l2tp_min_len(flags: int) -> int =
  6 + (((flags & 16384) != 0) ? 2 : 0) +
  (((flags & 2048) != 0) ? 4 : 0) +
  (((flags & 512) != 0) ? 2 : 0);

/// [net l2 l4] l2tp validate. Params: (flags, avail). Returns: int (negative/non-zero signals contract error).
fn l2tp_validate(flags: int, avail: int) -> int =
  (flags & 15) != 2 ? gs_hdr_err1() :
  ((flags & 13552) != 0 ? gs_hdr_err2() :
  (avail < l2tp_min_len(flags) ? gs_hdr_err3() : gs_hdr_ok()));

/// Restored Wave 9 PQC-safe std helper `eth_hdr_len`.
fn eth_hdr_len() -> int = 14;
