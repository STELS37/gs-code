// std/icmpv4_hdr.gs — RFC 792 ICMPv4 Header Framing Contract (Pure-GS)
// Validates min_len>=8, echo req/rep (8/0) code==0, dest-unreach frag-needed (3/4) MTU bounds.

import std/hdr_status
fn icmp4_min_len() -> int = 8;

fn icmp4_validate_hdr(itype: int, code: int, pkt_len: int, mtu: int) -> int =
  pkt_len < icmp4_min_len() ? gs_hdr_err1() :
  ((itype == 0 || itype == 8) && code != 0 ? gs_hdr_err2() :
  (itype == 3 && code == 4 && (mtu < 68 || mtu > 65535) ? gs_hdr_err3() : gs_hdr_ok()));
