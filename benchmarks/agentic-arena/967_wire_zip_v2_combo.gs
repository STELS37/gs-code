import std/wire
import std/zip_lfh_hdr

// Arena v2 expansion (967_wire_zip_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_wire_status_oom() + zip_lfh_base_len() + a + b;
