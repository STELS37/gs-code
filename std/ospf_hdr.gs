// std/ospf_hdr.gs — RFC 2328 OSPFv2 24-Byte Common Header Contract (Pure-GS)
// Validates version==2, msg_type in 1..5 (Hello/DBD/LSR/LSU/LSAck),
// packet_len >= 24 and <= avail, and au_type in 0..2 (Null/Simple/Crypto).

import std/hdr_status
fn ospf_hdr_len() -> int = 24;

fn ospf_validate(ver: int, msg_type: int, pkt_len: int, au_type: int, avail: int) -> int =
  ver != 2 ? gs_hdr_err1() :
  (msg_type < 1 || msg_type > 5 ? gs_hdr_err2() :
  (pkt_len < ospf_hdr_len() || pkt_len > avail ? gs_hdr_err3() :
  (au_type < 0 || au_type > 2 ? gs_hdr_err4() : gs_hdr_ok())));
