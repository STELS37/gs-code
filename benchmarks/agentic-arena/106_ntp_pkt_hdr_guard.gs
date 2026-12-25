import std/ntp_pkt_hdr

// RFC 5905 NTPv4 48-byte header positive + fail-closed version guard.
fn solve(stratum:int, avail:int) -> int =
  let pos = ntp_validate(35, stratum, avail) in
  let neg = ntp_validate(11, stratum, avail) in
  (pos == 0 && neg == -2) ? (stratum + avail) : -1;
