// std/bgp_msg_hdr.gs — RFC 4271 BGP-4 19-Byte Message Header Contract (Pure-GS)
// Validates 16-byte marker all-0xFF flag, length in 19..4096 (<= avail),
// and msg_type in 1..4 (OPEN/UPDATE/NOTIFICATION/KEEPALIVE; KEEPALIVE must be 19 B).

import std/hdr_status
fn bgp_hdr_len() -> int = 19;
fn bgp_max_len() -> int = 4096;

fn bgp_validate(marker_all_ff: int, msg_len: int, msg_type: int, avail: int) -> int =
  marker_all_ff != 1 ? gs_hdr_err1() :
  (msg_type < 1 || msg_type > 4 ? gs_hdr_err3() :
  (msg_len < bgp_hdr_len() || msg_len > bgp_max_len() || msg_len > avail ? gs_hdr_err2() :
  (msg_type == 4 && msg_len != bgp_hdr_len() ? gs_hdr_err2() : gs_hdr_ok())));
