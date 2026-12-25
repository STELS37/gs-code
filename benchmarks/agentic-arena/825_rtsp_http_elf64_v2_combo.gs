import std/rtsp_status
import std/elf64_ehdr_check

// Arena v2 expansion (825_rtsp_http_elf64_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = rtsp_status_validate(10, a, 0) == 0 && elf64_ehdr_validate(2135247942, 2, 2, b, b) == 0 in
  let neg = rtsp_status_validate(15, 200, 0) == -1 && elf64_ehdr_validate(2135247942, 1, 1, 64, 64) == -3 in
  (pos && neg) ? (a + b + 6) : -1;
