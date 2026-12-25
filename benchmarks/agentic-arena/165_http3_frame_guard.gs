import std/http3_frame

// RFC 9114 HTTP/3 frame positive + forbidden HTTP/2 PRIORITY frame guard.
fn solve(flen:int, max_len:int) -> int =
  let pos = h3f_validate_frame(0, flen, false, max_len) in
  let neg = h3f_validate_frame(2, flen, false, max_len) in
  (pos == 0 && neg == -1) ? (flen + max_len) : -1;
