import std/tar_ustar_hdr

// POSIX.1-1988 USTAR 512-byte header positive + fail-closed magic guard.
fn solve(typeflag:int, size_bytes:int) -> int =
  let pos = tar_ustar_validate(1, 1, typeflag, size_bytes, 512) in
  let neg = tar_ustar_validate(0, 1, typeflag, size_bytes, 512) in
  (pos == 0 && neg == -2) ? (tar_block_size() + size_bytes) : -1;
