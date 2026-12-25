import std/hdr_status
import std/ip
// std/ipv4_hdr.gs — RFC 791 IPv4 Header Framing & Bounds Contract (Pure-GS)
// Validates version==4, IHL in [5..15], total_len >= IHL*4, fits avail buffer.

fn ip4_validate_hdr(ver_ihl: int, total_len: int, avail: int) -> int =
  ((ver_ihl >> 4) & 15) != 4 ? gs_hdr_err1() :
  ((ver_ihl & 15) < 5 || (ver_ihl & 15) > 15 ? gs_hdr_err2() :
  (total_len < (ver_ihl & 15) * 4 ? gs_hdr_err3() :
  (avail < total_len ? gs_hdr_err4() : gs_hdr_ok())));

fn ip4_hdr_bytes(ver_ihl: int) -> int = (ver_ihl & 15) * 4;
