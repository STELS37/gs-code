import std/http2_hpack_static
import std/http3_frame

// Cross-module: HPACK static/dynamic entry size + HTTP/3 forbidden PRIORITY guard.
fn solve(name_len:int, h3_len:int) -> int =
  let pos = hpack_validate_static_index(2) == 0 && hpack_fits_table(name_len, 20, 4096) && h3f_validate_frame(0, h3_len, false, 4096) == 0 in
  let neg = hpack_validate_static_index(62) == -1 && h3f_validate_frame(2, h3_len, false, 4096) == -1 in
  (pos && neg) ? (hpack_entry_size(name_len, 20, 4096) + h3_len + 4096) : -1;
