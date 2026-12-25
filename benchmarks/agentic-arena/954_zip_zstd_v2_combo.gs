import std/zip_lfh_hdr
import std/zstd_frame_hdr

// Arena v2 expansion (954_zip_zstd_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  zip_lfh_base_len() + (zstd_magic() & 255) + a + b;
