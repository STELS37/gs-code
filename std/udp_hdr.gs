// std/udp_hdr.gs — RFC 768 UDP 8-Byte Header Framing Contract (Pure-GS)
// Validates non-zero ports [1..65535], udp_len in [8..65535], and fits avail bytes.

import std/hdr_status
fn udp_hdr_len() -> int = 8;

fn udp_validate_hdr(src_port: int, dst_port: int, udp_len: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? gs_hdr_err1() :
  (udp_len < udp_hdr_len() || udp_len > 65535 ? gs_hdr_err2() :
  (avail < udp_len ? gs_hdr_err3() : gs_hdr_ok()));
