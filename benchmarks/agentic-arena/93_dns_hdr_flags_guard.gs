import std/dns_hdr_flags

// RFC 1035/6891 DNS header flags positive + fail-closed reserved-Z guard.
fn solve(flags:int, avail:int) -> int =
  let pos = dns_flags_validate(flags, avail) in
  let neg = dns_flags_validate(16, avail) in
  (pos == 0 && neg == -3) ? (flags + avail) : -1;
