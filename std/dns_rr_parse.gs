import std/dns_wire
// std/dns_rr_parse.gs — RFC 1035 DNS Resource Record Fixed-Tail Contract (Pure-GS)
// Validates class IN(1)/CH(3)/ANY(255), TTL in [0..604800], A rdlen==4, AAAA rdlen==16, fits avail.

fn dnsrr_ok() -> int = 0;
fn dnsrr_err_class() -> int = -1;
fn dnsrr_err_ttl() -> int = -2;
fn dnsrr_err_rdlen() -> int = -3;
fn dnsrr_err_trunc() -> int = -4;

fn dnsrr_validate(rtype: int, rclass: int, ttl: int, rdlen: int, avail: int) -> int =
  rclass != 1 && rclass != 3 && rclass != 255 ? dnsrr_err_class() :
  (ttl < 0 || ttl > 604800 ? dnsrr_err_ttl() :
  (rdlen < 0 || avail < 10 + rdlen ? dnsrr_err_trunc() :
  (rtype == 1 && rdlen != 4 ? dnsrr_err_rdlen() :
  (rtype == 28 && rdlen != 16 ? dnsrr_err_rdlen() : dnsrr_ok()))));
