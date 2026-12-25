import std/service_descriptor
import std/http2_frame

// Pillar 5 Zero-MD: GSD4 service descriptor + HTTP/2 9-byte frame header guard.
fn solve(max_bytes:int, h2_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (max_bytes + h2_len + h2f_header_len()) : -1;
