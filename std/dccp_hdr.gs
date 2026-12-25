// std/dccp_hdr.gs — RFC 4340 DCCP Header Contract (Pure-GS)
// Validates src/dst ports in 1..65535, data_offset >= 3 (12 B minimum),
// pkt_type in 0..9, and avail >= data_offset * 4.

import std/hdr_status
fn dccp_validate(src_port: int, dst_port: int, doff: int, pkt_type: int, avail: int) -> int =
  (src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535) ? gs_hdr_err1() :
  (doff < 3 ? gs_hdr_err2() :
  ((pkt_type < 0 || pkt_type > 9) ? gs_hdr_err3() :
  (avail < doff * 4 ? gs_hdr_err4() : gs_hdr_ok())));
