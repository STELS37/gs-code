import std/zstd_frame_hdr

// RFC 8878 Zstd frame header positive + fail-closed window-log guard.
fn solve(window_log:int, base:int) -> int =
  let pos = zstd_validate_hdr(zstd_magic(), 0, window_log) in
  let neg = zstd_validate_hdr(zstd_magic(), 0, 9) in
  (pos == 0 && neg == -2) ? (base + window_log) : -1;
