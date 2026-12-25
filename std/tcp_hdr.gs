// std/tcp_hdr.gs — RFC 9293 TCP Header Framing & Flag Sanity Contract (Pure-GS)
// Validates data_off in [5..15], fits avail, non-zero ports, rejects illegal SYN+FIN / SYN+RST.

import std/hdr_status
fn tcp_validate_hdr(src_port: int, dst_port: int, data_off: int, flags: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? gs_hdr_err1() :
  (data_off < 5 || data_off > 15 ? gs_hdr_err2() :
  (avail < data_off * 4 ? gs_hdr_err4() :
  (((flags & 3) == 3) || ((flags & 6) == 6) ? gs_hdr_err3() : gs_hdr_ok())));
