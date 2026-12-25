import std/http2_hpack_static
import std/http2_frame

// Arena v2 expansion (835_hpack_static_h2f_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = hpack_static_count() == a && hpack_validate_static_index(a) == 0 && h2f_header_len() == b && h2f_validate_header(128, 0, 0, 1, h2f_default_max_len()) == 0 in
  let neg = hpack_validate_static_index(a + 1) == -1 && h2f_validate_header(128, 4, 0, 1, h2f_default_max_len()) == -3 in
  (pos && neg) ? (a + b + 6) : -1;
