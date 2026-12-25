import std/x25519
import std/zstd_frame_hdr

// Arena v2 expansion (968_x25519_zstd_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_x25519_key_bytes() + (zstd_magic() & 255) + a + b;
