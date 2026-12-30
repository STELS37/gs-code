// tests/std/gs_swarm_conflict_canonical_minimal_witness_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-CONFLICT-CANONICAL-MINIMAL-WITNESS.

/// Choose canonical smaller witness identifier.
fn eb14_4_min_id(a: int, b: int) -> int =
  a <= b ? a : b;

/// Verify witness size is strictly positive and bounded.
fn eb14_4_size_ok(sz: int, cap: int) -> int =
  sz > 0 && sz <= cap ? 1 : 0;

/// Verify canonical ordering is preserved.
fn eb14_4_ord_ok(w_first: int, w_second: int) -> int =
  w_first > 0 && w_first <= w_second ? 1 : 0;

/// Run all GS-SWARM-CONFLICT-CANONICAL-MINIMAL-WITNESS contract checks.
effect(pure) fn main() -> int =
  eb14_4_min_id(5, 9) != 5 ? 1 :
  eb14_4_min_id(9, 5) != 5 ? 2 :
  eb14_4_size_ok(1, 8) != 1 ? 3 :
  eb14_4_size_ok(0, 8) != 0 ? 4 :
  eb14_4_size_ok(9, 8) != 0 ? 5 :
  eb14_4_ord_ok(2, 5) != 1 ? 6 :
  eb14_4_ord_ok(5, 2) != 0 ? 7 :
  0;
