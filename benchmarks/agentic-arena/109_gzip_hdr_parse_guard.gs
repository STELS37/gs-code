import std/gzip_hdr_parse

// RFC 1952 GZIP 10-byte member header positive + fail-closed magic guard.
fn solve(flags:int, avail:int) -> int =
  let pos = gzip_hdr_validate(31, 139, 8, flags, avail) in
  let neg = gzip_hdr_validate(31, 138, 8, flags, avail) in
  (pos == 0 && neg == -2) ? (gzip_hdr_min_len() + avail) : -1;
