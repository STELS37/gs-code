// Consolidated pure-GS domain module: std/net_misc_proto.gs
// Members: std/mpls_label.gs, std/ntp_packet.gs, std/sip_req_line.gs, std/ssh_pkt_framing.gs, std/syslog_pri.gs

// === begin std/mpls_label.gs ===
// std/mpls_label.gs — RFC 3032 MPLS 32-Bit Shim Header Contract (Pure-GS)
// Decodes label [31:12], TC [11:9], BoS [8], TTL [7:0]; rejects TTL==0 and reserved labels 4..15.

import "std/hdr_status.gs"
/// [net misc proto] mpls label. Params: (shim). Returns: int (negative/non-zero signals contract error).
fn mpls_label(shim: int) -> int = (shim >> 12) & 1048575;
/// [net misc proto] mpls ttl. Params: (shim). Returns: int (negative/non-zero signals contract error).
fn mpls_ttl(shim: int) -> int = shim & 255;
/// [net misc proto] mpls bos. Params: (shim). Returns: int (negative/non-zero signals contract error).
fn mpls_bos(shim: int) -> int = (shim >> 8) & 1;

/// [net misc proto] mpls validate shim. Params: (shim). Returns: int (negative/non-zero signals contract error).
fn mpls_validate_shim(shim: int) -> int =
  mpls_ttl(shim) == 0 ? gs_hdr_err1() :
  (mpls_label(shim) >= 4 && mpls_label(shim) <= 15 ? gs_hdr_err2() : gs_hdr_ok());
// === end std/mpls_label.gs ===

// === begin std/ntp_packet.gs ===
// std/ntp_packet.gs — Canonical RFC 5905 NTPv3/v4 48-Byte Packet Header Contract (Pure-GS)
// Validates packet_len/avail >= 48, LI in 0..3, VN in 3..4, Mode in 1..6, Stratum in 0..16.

/// [net misc proto] ntp validate header. Params: (pkt_len, li, vn, mode, stratum). Returns: int (negative/non-zero signals contract error).
fn ntp_validate_header(pkt_len: int, li: int, vn: int, mode: int, stratum: int) -> int =
  pkt_len < 48 ? gs_hdr_err1() :
  (li < 0 || li > 3 ? gs_hdr_err2() :
  (vn != 3 && vn != 4 ? gs_hdr_err3() :
  (mode < 1 || mode > 6 ? gs_hdr_err4() :
  (stratum < 0 || stratum > 16 ? gs_hdr_err5() : gs_hdr_ok()))));

// Packed LI_VN_MODE byte form (merged from ntp_pkt_hdr.gs; preserves -1/-2/-3/-4 codes).
/// [net misc proto] ntp validate. Params: (li_vn_mode, stratum, avail). Returns: int (negative/non-zero signals contract error).
fn ntp_validate(li_vn_mode: int, stratum: int, avail: int) -> int =
  let rc = ntp_validate_header(avail, (li_vn_mode >> 6) & 3, (li_vn_mode >> 3) & 7, li_vn_mode & 7, stratum) in
  rc <= -3 ? rc + 1 : rc;
// === end std/ntp_packet.gs ===

// === begin std/sip_req_line.gs ===
// std/sip_req_line.gs — RFC 3261 SIP/2.0 Request-Line Contract (Pure-GS)
// Validates method code (1..6: INVITE/ACK/OPTIONS/BYE/CANCEL/REGISTER),
// version==20 (SIP/2.0), uri_len in 1..2048, total_len >= uri_len + 10.

/// [net misc proto] sip validate req. Params: (method_id, ver_code, uri_len, avail). Returns: int (negative/non-zero signals contract error).
fn sip_validate_req(method_id: int, ver_code: int, uri_len: int, avail: int) -> int =
  (method_id < 1 || method_id > 6) ? gs_hdr_err1() :
  (ver_code != 20 ? gs_hdr_err2() :
  ((uri_len < 1 || uri_len > 2048) ? gs_hdr_err3() :
  (avail < uri_len + 10 ? gs_hdr_err4() : gs_hdr_ok())));
// === end std/sip_req_line.gs ===

// === begin std/ssh_pkt_framing.gs ===
// std/ssh_pkt_framing.gs — RFC 4253 SSH Binary Packet Protocol Framing Contract (Pure-GS)
// Validates packet_length in [12..35000], padding_length in [4..255], and block-size alignment.

/// [net misc proto] ssh max pkt. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ssh_max_pkt() -> int = 35000;

/// [net misc proto] ssh validate packet. Params: (pkt_len, pad_len, block_size). Returns: int (negative/non-zero signals contract error).
fn ssh_validate_packet(pkt_len: int, pad_len: int, block_size: int) -> int =
  pkt_len < gs_c_12() || pkt_len > ssh_max_pkt() ? gs_hdr_err1() :
  (pad_len < 4 || pad_len > 255 || pad_len >= pkt_len ? gs_hdr_err2() :
  (block_size != 8 && block_size != 16 ? gs_hdr_err3() :
  (((4 + pkt_len) % block_size) != 0 ? gs_hdr_err3() : gs_hdr_ok())));
// === end std/ssh_pkt_framing.gs ===

// === begin std/syslog_pri.gs ===
// std/syslog_pri.gs — RFC 5424 Syslog PRI Value (0..191) Contract (Pure-GS)
// PRI = facility*8 + severity; facility in [0..23], severity in [0..7].

/// [net misc proto] slg validate pri. Params: (pri). Returns: int (negative/non-zero signals contract error).
fn slg_validate_pri(pri: int) -> int =
  pri < 0 || pri > 191 ? gs_hdr_err1() : gs_hdr_ok();

/// [net misc proto] slg facility. Params: (pri). Returns: int (negative/non-zero signals contract error).
fn slg_facility(pri: int) -> int =
  pri < 0 || pri > 191 ? gs_hdr_err1() : pri >> 3;

/// [net misc proto] slg severity. Params: (pri). Returns: int (negative/non-zero signals contract error).
fn slg_severity(pri: int) -> int =
  pri < 0 || pri > 191 ? gs_hdr_err1() : pri & 7;

/// [net misc proto] slg encode pri. Params: (facility, severity). Returns: int (negative/non-zero signals contract error).
fn slg_encode_pri(facility: int, severity: int) -> int =
  facility < 0 || facility > 23 || severity < 0 || severity > 7 ? gs_hdr_err1() :
  (facility << 3) | severity;
// === end std/syslog_pri.gs ===

/// Restored Wave 10 helper `ntp_min_len` verbatim from 29d335895:std/ntp_packet.gs.
fn ntp_min_len() -> int = 48;
