import std/http2_frame

// RFC 9113 HTTP/2 9-byte frame header positive + oversized length guard.
fn solve(flen:int, stream_id:int) -> int =
  let pos = h2f_validate_header(flen, 0, 0, stream_id, 16384) in
  let neg = h2f_validate_header(20000, 0, 0, stream_id, 16384) in
  (pos == 0 && neg == -1) ? (flen + h2f_header_len()) : -1;
