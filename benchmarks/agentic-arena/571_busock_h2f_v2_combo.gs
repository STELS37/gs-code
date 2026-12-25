import std/bindgen_unix_sock
import std/http2_frame

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + HTTP/2 9-byte frame header.
fn solve(path_len:int, h2_len:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = busock_flags_safe(0) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (path_len + busock_max_path_len() + h2_len + h2f_header_len()) : -1;
