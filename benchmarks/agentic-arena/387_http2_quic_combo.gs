import std/http2_frame
import std/quic_varint_pkt

// Protocol: HTTP/2 9-byte frame header + QUIC long header fixed-bit guard.
fn solve(h2_len:int, udp_len:int) -> int =
  let pos = h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 && quic_validate_long_hdr(192, 8, 8, 0, udp_len) == 0 in
  let neg = h2f_validate_header(20000, 0, 0, 1, 16384) == -1 && quic_validate_long_hdr(64, 8, 8, 0, udp_len) == -4 in
  (pos && neg) ? (h2_len + h2f_header_len() + quic_varint_len_from_top2(2) + udp_len) : -1;
