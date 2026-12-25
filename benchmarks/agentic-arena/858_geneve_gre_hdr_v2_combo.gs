import std/geneve_hdr
import std/gre_hdr

// Arena v2 expansion (858_geneve_gre_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let gk = geneve_hdr_len(a) == 16 && geneve_validate(a, 0, 2048, 100, 0, b) == 0 && geneve_validate(64, 0, 2048, 100, 0, b) == -1 in
  let rk = gre_hdr_len(32768) == 8 && gre_validate(32768, 2048, 8) == 0 && gre_validate(1, 2048, 8) == -1 in
  (gk && rk) ? (geneve_hdr_len(a) + gre_hdr_len(32768) + b) : -1;
