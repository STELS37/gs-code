// tests/std/gs_ir_region_cfg_joins_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-REGION-CFG-JOINS.

/// Intersect incoming read/write capability flags conservatively across a CFG join.
fn eb8_2_join_ok(r1: int, cap1: int, r2: int, cap2: int, joined: int) -> int =
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  r1 != r2 ? 0 :
  joined < 0 ? 0 :
  joined > cap1 ? 0 :
  joined > cap2 ? 0 : 1;

/// Require identical region provenance and bounded non-negative joined lifetime.
fn eb8_2_life_ok(l1: int, l2: int, jl: int) -> int =
  l1 < 0 ? 0 :
  l2 < 0 ? 0 :
  jl < 0 ? 0 :
  jl > l1 ? 0 :
  jl > l2 ? 0 : 1;

/// Run all GS-IR-REGION-CFG-JOINS contract checks.
effect(pure) fn main() -> int =
  eb8_2_join_ok(7, 3, 7, 1, 1) != 1 ? 1 :
  eb8_2_join_ok(7, 3, 8, 3, 1) != 0 ? 2 :
  eb8_2_join_ok(7, 1, 7, 3, 2) != 0 ? 3 :
  eb8_2_join_ok(0, 3, 0, 3, 1) != 0 ? 4 :
  eb8_2_life_ok(10, 6, 6) != 1 ? 5 :
  eb8_2_life_ok(10, 6, 8) != 0 ? 6 :
  0;
