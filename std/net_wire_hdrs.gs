// Consolidated pure-GS domain module: std/net_wire_hdrs.gs
// Members: std/ah_hdr.gs, std/amqp_frame_hdr.gs, std/arp_hdr.gs, std/bgp_msg_hdr.gs, std/sctp_chunk_hdr.gs, std/sctp_common_hdr.gs, std/tcp_hdr.gs, std/udp_hdr.gs

// === begin std/ah_hdr.gs ===
// std/ah_hdr.gs — RFC 4302 IPsec AH Header Contract (Pure-GS)
// Validates reserved==0, SPI >= 256, payload_len >= 1, total bytes = (payload_len + 2) * 4 <= avail.

import "std/hdr_status.gs"
/// [net wire hdrs] ah total bytes. Params: (payload_len). Returns: int (negative/non-zero signals contract error).
fn ah_total_bytes(payload_len: int) -> int =
  (payload_len + 2) * 4;

/// [net wire hdrs] ah validate. Params: (payload_len, reserved, spi, avail). Returns: int (negative/non-zero signals contract error).
fn ah_validate(payload_len: int, reserved: int, spi: int, avail: int) -> int =
  reserved != 0 ? gs_hdr_err1() :
  ((spi < 256 || spi > 4294967295) ? gs_hdr_err2() :
  ((payload_len < 1 || avail < ah_total_bytes(payload_len)) ? gs_hdr_err3() : gs_hdr_ok()));
// === end std/ah_hdr.gs ===

// === begin std/amqp_frame_hdr.gs ===
// std/amqp_frame_hdr.gs — AMQP 0-9-1 7-Byte Frame Header Contract (Pure-GS)
// Validates frame_type in {1=METHOD,2=HEADER,3=BODY,8=HEARTBEAT},
// frame_end==0xCE (206), heartbeat must have channel==0 & size==0, avail >= 8 + size.

/// [net wire hdrs] amqp hdr len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn amqp_hdr_len() -> int = 7;
/// [net wire hdrs] amqp frame end. Params: (none). Returns: int (negative/non-zero signals contract error).
fn amqp_frame_end() -> int = 206;

/// [net wire hdrs] amqp validate. Params: (ftype, channel, size, fend, avail). Returns: int (negative/non-zero signals contract error).
fn amqp_validate(ftype: int, channel: int, size: int, fend: int, avail: int) -> int =
  (ftype != 1 && ftype != 2 && ftype != 3 && ftype != 8) ? gs_hdr_err1() :
  ((ftype == 8 && (channel != 0 || size != 0)) ? gs_hdr_err4() :
  ((size < 0 || avail < amqp_hdr_len() + size + 1) ? gs_hdr_err2() :
  (fend != amqp_frame_end() ? gs_hdr_err3() : gs_hdr_ok())));
// === end std/amqp_frame_hdr.gs ===

// === begin std/arp_hdr.gs ===
// std/arp_hdr.gs — RFC 826 ARP Ethernet/IPv4 (28-Byte) Packet Contract (Pure-GS)
// Validates htype==1 (Ethernet), ptype==0x0800 (IPv4), hlen==6, plen==4, oper in {1=REQ,2=REP}.

/// [net wire hdrs] arp pkt len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn arp_pkt_len() -> int = 28;

/// [net wire hdrs] arp validate. Params: (htype, ptype, hlen, plen, oper, avail). Returns: int (negative/non-zero signals contract error).
fn arp_validate(htype: int, ptype: int, hlen: int, plen: int, oper: int, avail: int) -> int =
  avail < arp_pkt_len() ? gs_hdr_err3() :
  (htype != 1 ? gs_hdr_err1() :
  (ptype != 2048 ? gs_hdr_err2() :
  (hlen != 6 || plen != 4 ? gs_hdr_err3() :
  (oper != 1 && oper != 2 ? gs_hdr_err4() : gs_hdr_ok()))));
// === end std/arp_hdr.gs ===

// === begin std/bgp_msg_hdr.gs ===
// std/bgp_msg_hdr.gs — RFC 4271 BGP-4 19-Byte Message Header Contract (Pure-GS)
// Validates 16-byte marker all-0xFF flag, length in 19..4096 (<= avail),
// and msg_type in 1..4 (OPEN/UPDATE/NOTIFICATION/KEEPALIVE; KEEPALIVE must be 19 B).

/// [net wire hdrs] bgp hdr len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn bgp_hdr_len() -> int = 19;
/// [net wire hdrs] bgp validate. Params: (marker_all_ff, msg_len, msg_type, avail). Returns: int (negative/non-zero signals contract error).
fn bgp_validate(marker_all_ff: int, msg_len: int, msg_type: int, avail: int) -> int =
  marker_all_ff != 1 ? gs_hdr_err1() :
  (msg_type < 1 || msg_type > 4 ? gs_hdr_err3() :
  (msg_len < bgp_hdr_len() || msg_len > gs_c_4096() || msg_len > avail ? gs_hdr_err2() :
  (msg_type == 4 && msg_len != bgp_hdr_len() ? gs_hdr_err2() : gs_hdr_ok())));
// === end std/bgp_msg_hdr.gs ===

// === begin std/sctp_chunk_hdr.gs ===
// std/sctp_chunk_hdr.gs — RFC 4960/9260 SCTP Common & Chunk Header Contract (Pure-GS)
// Common header is 12 B (non-zero verification tag except INIT type=1).
// Chunk length >= 4 B and padded to 4-byte boundary within available bytes.

import "std/net_tunnel_vpn.gs"
/// [net wire hdrs] sctp chunk padded. Params: (len). Returns: int (negative/non-zero signals contract error).
fn sctp_chunk_padded(len: int) -> int = nl_align4(len);

/// [net wire hdrs] sctp validate. Params: (src_port, dst_port, vtag, chunk_type, chunk_len, avail). Returns: int (negative/non-zero signals contract error).
fn sctp_validate(src_port: int, dst_port: int, vtag: int, chunk_type: int, chunk_len: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? gs_hdr_err2() :
  (chunk_type != 1 && vtag == 0 ? gs_hdr_err3() :
  (chunk_len < gs_c_4() || avail < 12 + sctp_chunk_padded(chunk_len) ? gs_hdr_err1() : gs_hdr_ok()));
// === end std/sctp_chunk_hdr.gs ===

// === begin std/sctp_common_hdr.gs ===
// std/sctp_common_hdr.gs — RFC 9260 SCTP 12-Byte Common Header Contract (Pure-GS)
// Validates src_port & dst_port in 1..65535, avail >= 12, and non-zero CRC32C guard flag.

/// [net wire hdrs] sctp common validate. Params: (src_port, dst_port, crc_ok, avail). Returns: int (negative/non-zero signals contract error).
fn sctp_common_validate(src_port: int, dst_port: int, crc_ok: int, avail: int) -> int =
  avail < 12 ? gs_hdr_err2() :
  ((src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535) ? gs_hdr_err1() :
  (crc_ok != 1 ? gs_hdr_err3() : gs_hdr_ok()));
// === end std/sctp_common_hdr.gs ===

// === begin std/tcp_hdr.gs ===
// std/tcp_hdr.gs — RFC 9293 TCP Header Framing & Flag Sanity Contract (Pure-GS)
// Validates data_off in [5..15], fits avail, non-zero ports, rejects illegal SYN+FIN / SYN+RST.

/// [net wire hdrs] tcp validate hdr. Params: (src_port, dst_port, data_off, flags, avail). Returns: int (negative/non-zero signals contract error).
fn tcp_validate_hdr(src_port: int, dst_port: int, data_off: int, flags: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? gs_hdr_err1() :
  (data_off < 5 || data_off > 15 ? gs_hdr_err2() :
  (avail < data_off * 4 ? gs_hdr_err4() :
  (((flags & 3) == 3) || ((flags & 6) == 6) ? gs_hdr_err3() : gs_hdr_ok())));
/// [net wire hdrs] tcp socket bpf allowed. Params: (domain, sock_type). Returns: int (1 if allowed, 0 otherwise).
fn tcp_socket_bpf_allowed(domain: int, sock_type: int) -> int =
  ((domain == 2 || domain == 10) && ((sock_type & 255) == 1)) ? 1 : 0;
// === end std/tcp_hdr.gs ===

// === begin std/udp_hdr.gs ===
// std/udp_hdr.gs — RFC 768 UDP 8-Byte Header Framing Contract (Pure-GS)
// Validates non-zero ports [1..65535], udp_len in [8..65535], and fits avail bytes.

/// [net wire hdrs] udp validate hdr. Params: (src_port, dst_port, udp_len, avail). Returns: int (negative/non-zero signals contract error).
fn udp_validate_hdr(src_port: int, dst_port: int, udp_len: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? gs_hdr_err1() :
  (udp_len < gs_c_8() || udp_len > 65535 ? gs_hdr_err2() :
  (avail < udp_len ? gs_hdr_err3() : gs_hdr_ok()));
// === end std/udp_hdr.gs ===

/// Restored Wave 9 PQC-safe std helper `sctp_hdr_len`.
fn sctp_hdr_len() -> int = 12;

/// Restored Wave 10 helper `sctp_common_len` verbatim from 29d335895:std/sctp_chunk_hdr.gs.
fn sctp_common_len() -> int = 12;
