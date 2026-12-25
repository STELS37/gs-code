// std/icmpv6_header.gs — RFC 4443 / RFC 4861 ICMPv6 & NDP Header Contract (Pure-GS)
// Validates min_len>=4, Packet Too Big MTU>=1280, and NDP (types 133..137) hop_limit==255.

import std/hdr_status
fn icmp6_min_len() -> int = 4;
fn icmp6_min_ipv6_mtu() -> int = 1280;

fn icmp6_is_ndp(itype: int) -> bool = itype >= 133 && itype <= 137;

fn icmp6_validate_header(itype: int, code: int, pkt_len: int, hop_limit: int, mtu: int) -> int =
  pkt_len < icmp6_min_len() ? gs_hdr_err1() :
  (code < 0 || code > 255 ? gs_hdr_err4() :
  (icmp6_is_ndp(itype) && (hop_limit != 255 || code != 0) ? gs_hdr_err3() :
  (itype == 2 && mtu < icmp6_min_ipv6_mtu() ? gs_hdr_err2() :
  ((itype == 128 || itype == 129) && code != 0 ? gs_hdr_err4() : gs_hdr_ok()))));
