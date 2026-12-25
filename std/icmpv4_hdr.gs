// std/icmpv4_hdr.gs — RFC 792 ICMPv4 Header Framing Contract (Pure-GS)
// Validates min_len>=8, echo req/rep (8/0) code==0, dest-unreach frag-needed (3/4) MTU bounds.

fn icmp4_min_len() -> int = 8;
fn icmp4_ok() -> int = 0;
fn icmp4_err_len() -> int = -1;
fn icmp4_err_code() -> int = -2;
fn icmp4_err_mtu() -> int = -3;

fn icmp4_validate_hdr(itype: int, code: int, pkt_len: int, mtu: int) -> int =
  pkt_len < icmp4_min_len() ? icmp4_err_len() :
  ((itype == 0 || itype == 8) && code != 0 ? icmp4_err_code() :
  (itype == 3 && code == 4 && (mtu < 68 || mtu > 65535) ? icmp4_err_mtu() : icmp4_ok()));
