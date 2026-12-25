import std/sha256
import std/smb2_hdr
import std/tar_ustar_hdr
import std/tls13

// Arena v2 expansion (950_arena_950_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_sha256_block_bytes() + smb2_hdr_len() + tar_block_size() + std_tls13_legacy_version() + a + b;
