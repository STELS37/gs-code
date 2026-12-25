import std/tar_ustar_hdr
import std/tls13

// Arena v2 expansion (938_tar_tls13_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  tar_block_size() + std_tls13_legacy_version() + a + b;
