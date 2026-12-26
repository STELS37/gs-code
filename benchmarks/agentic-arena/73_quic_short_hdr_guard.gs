import std/quic_varint_pkt

// RFC 9000 QUIC 1-RTT short header positive + fail-closed form-bit guard.
fn solve(dcid_len:int, avail:int) -> int =
  let pos = quic_short_validate(65, dcid_len, avail) in
  let neg = quic_short_validate(193, dcid_len, avail) in
  (pos == 0 && neg == -1) ? (1 + dcid_len + 2) : -1;
