import std/ntp_packet

// RFC 5905 NTPv4 48-byte packet positive + fail-closed version guard.
fn solve(vn:int, pkt_len:int) -> int =
  let pos = ntp_validate_header(pkt_len, 0, vn, 3, 2) in
  let neg = ntp_validate_header(pkt_len, 0, 2, 3, 2) in
  (pos == 0 && neg == -3) ? (pkt_len + vn) : -1;
