import std/quic_varint_pkt
import std/http3_frame

// Cross-module: QUIC long header + HTTP/3 forbidden H2 frame reject.
fn solve(udp_len:int, flen:int) -> int =
  let pos = quic_validate_long_hdr(192, 8, 8, 0, udp_len) == 0 && h3f_validate_frame(0, flen, false, 4096) == 0 in
  let neg = h3f_validate_frame(2, flen, false, 4096) == -1 in
  (pos && neg) ? (udp_len + flen) : -1;
