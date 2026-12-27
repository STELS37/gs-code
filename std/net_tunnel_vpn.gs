// std/net_tunnel_vpn.gs — Consolidated domain module (Stage 2 Wave 3: 6 modules merged)
import "std/hdr_status.gs"

// ---- merged from std/esp_hdr.gs ----
// std/esp_hdr.gs — RFC 4303 IPsec ESP 8-Byte Header Contract (Pure-GS)
// Validates avail >= 8 + iv_len + icv_len, SPI >= 256 (0..255 reserved per RFC 4303),
// and iv_len in 0..32, icv_len in 0..32.

/// [net tunnel vpn] esp validate. Params: (spi, iv_len, icv_len, avail). Returns: int (negative/non-zero signals contract error).
fn esp_validate(spi: int, iv_len: int, icv_len: int, avail: int) -> int =
  (spi < 256 || spi > 4294967295) ? gs_hdr_err1() :
  ((iv_len < 0 || iv_len > 32 || icv_len < 0 || icv_len > 32 || avail < gs_c_8() + iv_len + icv_len) ? gs_hdr_err2() : gs_hdr_ok());

// ---- merged from std/ikev2_hdr.gs ----
// std/ikev2_hdr.gs — RFC 7296 IKEv2 28-Byte Header Contract (Pure-GS)
// Validates version==0x20 (32), exchange_type in 34..37 (SA_INIT/AUTH/CREATE_CHILD/INFO),
// and msg_len >= 28 (<= avail).

/// [net tunnel vpn] ikev2 validate. Params: (ver, exch_type, msg_len, avail). Returns: int (negative/non-zero signals contract error).
fn ikev2_validate(ver: int, exch_type: int, msg_len: int, avail: int) -> int =
  ver != 32 ? gs_hdr_err1() :
  ((exch_type < 34 || exch_type > 37) ? gs_hdr_err2() :
  ((msg_len < 28 || msg_len > avail) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/wireguard_msg_hdr.gs ----
// std/wireguard_msg_hdr.gs — WireGuard Transport/Handshake Header Contract (Pure-GS)
// Validates message type (1=Init 148B, 2=Resp 92B, 3=Cookie 64B, 4=Transport >=32B)
// and 3 reserved zero bytes (rsv_zero==1).

/// [net tunnel vpn] wg min len. Params: (msg_type). Returns: int (negative/non-zero signals contract error).
fn wg_min_len(msg_type: int) -> int =
  msg_type == 1 ? 148 : (msg_type == 2 ? 92 : (msg_type == 3 ? 64 : (msg_type == 4 ? 32 : -1)));

/// [net tunnel vpn] wg validate. Params: (msg_type, rsv_zero, avail). Returns: int (negative/non-zero signals contract error).
fn wg_validate(msg_type: int, rsv_zero: int, avail: int) -> int =
  let need = wg_min_len(msg_type) in
  need < 0 ? gs_hdr_err1() :
  (rsv_zero != 1 ? gs_hdr_err2() :
  (avail < need ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/pptp_ctl_hdr.gs ----
// std/pptp_ctl_hdr.gs — RFC 2637 PPTP 12-Byte Control Header Contract (Pure-GS)
// Validates msg_type==1 (control), magic_cookie==0x1A2B3C4D (439041101),
// ctl_type in 1..15, and length >= 12 (<= avail).

/// [net tunnel vpn] pptp magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pptp_magic() -> int = 439041101;
/// [net tunnel vpn] pptp validate. Params: (pkt_len, msg_type, magic, ctl_type, avail). Returns: int (negative/non-zero signals contract error).
fn pptp_validate(pkt_len: int, msg_type: int, magic: int, ctl_type: int, avail: int) -> int =
  (pkt_len < gs_c_12() || pkt_len > avail) ? gs_hdr_err1() :
  (msg_type != 1 ? gs_hdr_err2() :
  (magic != pptp_magic() ? gs_hdr_err3() :
  ((ctl_type < 1 || ctl_type > 15) ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/ospf_hdr.gs ----
// std/ospf_hdr.gs — RFC 2328 OSPFv2 24-Byte Common Header Contract (Pure-GS)
// Validates version==2, msg_type in 1..5 (Hello/DBD/LSR/LSU/LSAck),
// packet_len >= 24 and <= avail, and au_type in 0..2 (Null/Simple/Crypto).

/// [net tunnel vpn] ospf validate. Params: (ver, msg_type, pkt_len, au_type, avail). Returns: int (negative/non-zero signals contract error).
fn ospf_validate(ver: int, msg_type: int, pkt_len: int, au_type: int, avail: int) -> int =
  ver != 2 ? gs_hdr_err1() :
  (msg_type < 1 || msg_type > 5 ? gs_hdr_err2() :
  (pkt_len < 24 || pkt_len > avail ? gs_hdr_err3() :
  (au_type < 0 || au_type > 2 ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/netlink_hdr.gs ----
// std/netlink_hdr.gs — Linux Netlink nlmsghdr (16-Byte) Framing Contract (Pure-GS)
// Validates nlmsg_len>=16, 4-byte aligned, fits avail bytes, and NLM_F_* flags bounded to u16.

/// [net tunnel vpn] nl align4. Params: (n). Returns: int (negative/non-zero signals contract error).
fn nl_align4(n: int) -> int = (n + 3) & -4;

/// [net tunnel vpn] nl validate hdr. Params: (nlmsg_len, nlmsg_flags, avail). Returns: int (negative/non-zero signals contract error).
fn nl_validate_hdr(nlmsg_len: int, nlmsg_flags: int, avail: int) -> int =
  nlmsg_flags < 0 || nlmsg_flags > 65535 ? gs_hdr_err4() :
  (nlmsg_len < gs_c_16() || nlmsg_len > gs_c_65536() ? gs_hdr_err1() :
  ((nlmsg_len & 3) != 0 ? gs_hdr_err2() :
  (avail < nlmsg_len ? gs_hdr_err3() : gs_hdr_ok())));

/// Restored Wave 9 PQC-safe std helper `ospf_hdr_len`.
fn ospf_hdr_len() -> int = 24;

/// Restored Wave 10 helper `ikev2_hdr_len` verbatim from dfaee1897:std/ikev2_hdr.gs.
fn ikev2_hdr_len() -> int = 28;
