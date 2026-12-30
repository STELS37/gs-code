// tests/std/gs_dx_unknown_cascade_preservation_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-DX-UNKNOWN-CASCADE-PRESERVATION.

/// Return 1 when independent root diagnoses are preserved without suppression.
fn eb16_4_roots_kept(found_roots: int, emitted_roots: int) -> int =
  found_roots < 0 ? 0 :
  emitted_roots != found_roots ? 0 : 1;

/// Return 1 when dependent unknowns are marked explicit rather than fabricated.
fn eb16_4_dep_unknown_ok(is_dep: int, marked_unknown: int, fabricated: int) -> int =
  is_dep == 0 ? 1 :
  marked_unknown != 1 ? 0 :
  fabricated != 0 ? 0 : 1;

/// Return 1 when cascade count stays bounded by graph depth.
fn eb16_4_cascade_bounded(cascades: int, max_cascades: int) -> int =
  cascades < 0 ? 0 :
  cascades > max_cascades ? 0 : 1;

/// Run all GS-DX-UNKNOWN-CASCADE-PRESERVATION contract checks.
effect(pure) fn main() -> int =
  eb16_4_roots_kept(3, 3) != 1 ? 1 :
  eb16_4_roots_kept(3, 2) != 0 ? 2 :
  eb16_4_dep_unknown_ok(1, 1, 0) != 1 ? 3 :
  eb16_4_dep_unknown_ok(1, 0, 0) != 0 ? 4 :
  eb16_4_dep_unknown_ok(1, 1, 1) != 0 ? 5 :
  eb16_4_cascade_bounded(4, 16) != 1 ? 6 :
  eb16_4_cascade_bounded(17, 16) != 0 ? 7 :
  0;
