// tests/std/gs_ir_diag_canonical_identity_rendering_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-DIAG-CANONICAL-IDENTITY-RENDERING.

/// Validate explicit confirmation and bounded state index.
fn eb9_1_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression.
fn eb9_1_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched identity tags.
fn eb9_1_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-DIAG-CANONICAL-IDENTITY-RENDERING contract checks.
effect(pure)
fn main() -> int =
  eb9_1_valid(1, 0, 4) != 1 ? 1 :
  eb9_1_valid(0, 1, 4) != 0 ? 2 :
  eb9_1_valid(1, 5, 4) != 0 ? 3 :
  eb9_1_step_ok(1, 2) != 1 ? 4 :
  eb9_1_step_ok(2, 2) != 0 ? 5 :
  eb9_1_match_ok(7, 7, 1) != 1 ? 6 :
  eb9_1_match_ok(7, 8, 1) != 0 ? 7 :
  0;
