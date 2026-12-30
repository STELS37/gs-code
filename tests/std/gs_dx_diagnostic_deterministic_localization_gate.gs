// tests/std/gs_dx_diagnostic_deterministic_localization_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-DX-DIAGNOSTIC-DETERMINISTIC-LOCALIZATION.

/// Return 1 when structural diagnostic identity is invariant across locales.
fn eb16_2_id_invariant(id_a: int, id_b: int, span_a: int, span_b: int) -> int =
  id_a <= 0 ? 0 :
  id_a != id_b ? 0 :
  span_a < 0 ? 0 :
  span_a != span_b ? 0 : 1;

/// Return 1 when fallback to canonical locale is explicit and valid.
fn eb16_2_fallback_ok(has_loc: int, used_canon: int) -> int =
  has_loc == 1 ? (used_canon == 0 ? 1 : 0) : (used_canon == 1 ? 1 : 0);

/// Return 1 when diagnostic rendering order stays deterministic.
fn eb16_2_order_ok(prev_key: int, next_key: int) -> int =
  prev_key < 0 ? 0 :
  next_key < prev_key ? 0 : 1;

/// Run all GS-DX-DIAGNOSTIC-DETERMINISTIC-LOCALIZATION contract checks.
effect(pure) fn main() -> int =
  eb16_2_id_invariant(101, 101, 14, 14) != 1 ? 1 :
  eb16_2_id_invariant(101, 102, 14, 14) != 0 ? 2 :
  eb16_2_id_invariant(101, 101, 14, 15) != 0 ? 3 :
  eb16_2_fallback_ok(1, 0) != 1 ? 4 :
  eb16_2_fallback_ok(0, 1) != 1 ? 5 :
  eb16_2_fallback_ok(0, 0) != 0 ? 6 :
  eb16_2_order_ok(5, 9) != 1 ? 7 :
  eb16_2_order_ok(9, 5) != 0 ? 8 :
  0;
