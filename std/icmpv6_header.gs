// std/icmpv6_header.gs — RFC 4443 / RFC 4861 ICMPv6 & NDP Header Contract (Pure-GS)
// Validates min_len>=4, Packet Too Big MTU>=1280, and NDP (types 133..137) hop_limit==255.

fn icmp6_min_len() -> int = 4;
fn icmp6_min_ipv6_mtu() -> int = 1280;
fn icmp6_ok() -> int = 0;
fn icmp6_err_len() -> int = -1;
fn icmp6_err_mtu() -> int = -2;
fn icmp6_err_hop() -> int = -3;
fn icmp6_err_code() -> int = -4;

fn icmp6_is_ndp(itype: int) -> bool = itype >= 133 && itype <= 137;

fn icmp6_validate_header(itype: int, code: int, pkt_len: int, hop_limit: int, mtu: int) -> int =
  pkt_len < icmp6_min_len() ? icmp6_err_len() :
  (code < 0 || code > 255 ? icmp6_err_code() :
  (icmp6_is_ndp(itype) && (hop_limit != 255 || code != 0) ? icmp6_err_hop() :
  (itype == 2 && mtu < icmp6_min_ipv6_mtu() ? icmp6_err_mtu() :
  ((itype == 128 || itype == 129) && code != 0 ? icmp6_err_code() : icmp6_ok()))));
