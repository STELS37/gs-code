import std/geneve_hdr
import std/gre_hdr

// Arena v2 expansion (962_geneve_gre_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  geneve_hdr_len(a) + gre_hdr_len(b) + a + b;
