// tests/std/gs_surface_canonical_expression_body_import_parity_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY.

/// Validate explicit enablement and bounded index.
fn eb11_1_valid(enabled: int, idx: int, max_idx: int) -> int =
  enabled == 0 ? 0 :
  idx < 0 ? 0 :
  idx > max_idx ? 0 : 1;

/// Verify deterministic monotonic progression.
fn eb11_1_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject mismatched or unconfirmed identity tags.
fn eb11_1_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY contract checks.
effect(pure) fn main() -> int =
  eb11_1_valid(1, 0, 4) != 1 ? 1 :
  eb11_1_valid(0, 1, 4) != 0 ? 2 :
  eb11_1_valid(1, 5, 4) != 0 ? 3 :
  eb11_1_step_ok(1, 2) != 1 ? 4 :
  eb11_1_step_ok(2, 2) != 0 ? 5 :
  eb11_1_match_ok(9, 9, 1) != 1 ? 6 :
  eb11_1_match_ok(9, 10, 1) != 0 ? 7 :
  0;
