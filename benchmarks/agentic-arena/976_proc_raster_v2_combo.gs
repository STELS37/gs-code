import std/proc
import std/raster-image

// Arena v2 milestone (976_proc_raster_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_sys_dup2() + std_raster_rgba_bytes() + a + b;
