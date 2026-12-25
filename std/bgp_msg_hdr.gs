// std/bgp_msg_hdr.gs — RFC 4271 BGP-4 19-Byte Message Header Contract (Pure-GS)
// Validates 16-byte marker all-0xFF flag, length in 19..4096 (<= avail),
// and msg_type in 1..4 (OPEN/UPDATE/NOTIFICATION/KEEPALIVE; KEEPALIVE must be 19 B).

fn bgp_hdr_len() -> int = 19;
fn bgp_max_len() -> int = 4096;
fn bgp_ok() -> int = 0;
fn bgp_err_marker() -> int = -1;
fn bgp_err_len() -> int = -2;
fn bgp_err_type() -> int = -3;

fn bgp_validate(marker_all_ff: int, msg_len: int, msg_type: int, avail: int) -> int =
  marker_all_ff != 1 ? bgp_err_marker() :
  (msg_type < 1 || msg_type > 4 ? bgp_err_type() :
  (msg_len < bgp_hdr_len() || msg_len > bgp_max_len() || msg_len > avail ? bgp_err_len() :
  (msg_type == 4 && msg_len != bgp_hdr_len() ? bgp_err_len() : bgp_ok())));
