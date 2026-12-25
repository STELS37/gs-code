import std/http2_frame
import std/http2_hpack_static

// Cross-module: HTTP/2 frame validation + HPACK dynamic entry budget.
fn solve(flen:int, val_len:int) -> int =
  let pos = h2f_validate_header(flen, 1, 4, 1, 16384) == 0 && hpack_validate_static_index(2) == 0 in
  let sz = hpack_entry_size(10, val_len, 4096) in
  (pos && sz > 0) ? (flen + sz - 1) : -1;
