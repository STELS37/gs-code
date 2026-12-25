import std/quic_varint_pkt

// RFC 9000 QUIC long header positive + unset fixed-bit fail-closed guard.
fn solve(dcid_len:int, udp_len:int) -> int =
  let pos = quic_validate_long_hdr(192, dcid_len, 8, 0, udp_len) in
  let neg = quic_validate_long_hdr(64, dcid_len, 8, 0, udp_len) in
  (pos == 0 && neg == -4) ? (quic_varint_len_from_top2(2) + udp_len) : -1;
