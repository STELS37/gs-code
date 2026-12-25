import std/macho64_hdr
import std/rtsp_status

// Arena v2 expansion (829_macho64_arm64_rtsp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = macho64_validate(4277009103, 16777228, 6, 32, a) == 0 && rtsp_status_validate(20, b, 5) == 0 in
  let neg = macho64_validate(4277009103, 16777228, 12, 0, 32) == -4 && rtsp_status_validate(20, 600, 1) == -2 in
  (pos && neg) ? (a + b + 6) : -1;
