import std/uri
import std/http2_frame

// Network/Protocol: URI byte safety bound + HTTP/2 9-byte frame header guard.
fn solve(max_uri:int, h2_len:int) -> int =
  let pos = std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = std_uri_byte_safe(92) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (max_uri + h2_len + h2f_header_len()) : -1;
