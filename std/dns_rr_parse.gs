import std/hdr_status
import std/dns_wire
// std/dns_rr_parse.gs — RFC 1035 DNS Resource Record Fixed-Tail Contract (Pure-GS)
// Validates class IN(1)/CH(3)/ANY(255), TTL in [0..604800], A rdlen==4, AAAA rdlen==16, fits avail.

fn dnsrr_validate(rtype: int, rclass: int, ttl: int, rdlen: int, avail: int) -> int =
  rclass != 1 && rclass != 3 && rclass != 255 ? gs_hdr_err1() :
  (ttl < 0 || ttl > 604800 ? gs_hdr_err2() :
  (rdlen < 0 || avail < 10 + rdlen ? gs_hdr_err4() :
  (rtype == 1 && rdlen != 4 ? gs_hdr_err3() :
  (rtype == 28 && rdlen != 16 ? gs_hdr_err3() : gs_hdr_ok()))));
