import std/gzip_header
import std/tcp_hdr

// Arena v2 expansion (831_gzip_tcp_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gz_validate_header(a, b, 8, 0, 10) == 0 && tcp_validate_hdr(443, 8443, 5, 2, 20) == 0 in
  let neg = gz_validate_header(a, b, 8, 32, 10) == -3 && tcp_validate_hdr(443, 8443, 5, 3, 20) == -3 in
  (pos && neg) ? (a + b + 6) : -1;
