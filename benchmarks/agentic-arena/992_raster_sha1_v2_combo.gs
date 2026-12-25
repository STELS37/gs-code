import std/raster-image
import std/sha1

// Arena v2 milestone (992_raster_sha1_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_raster_rgba_bytes() + std_sha1_block_bytes() + a + b;
