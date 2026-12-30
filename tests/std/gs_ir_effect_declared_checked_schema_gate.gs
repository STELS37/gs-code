// tests/std/gs_ir_effect_declared_checked_schema_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-EFFECT-DECLARED-CHECKED-SCHEMA.

/// Validate explicit confirmation and bounded effect schema index.
fn eb7_5_valid(confirmed: int, schema_id: int, max_schema: int) -> int =
  confirmed == 0 ? 0 :
  schema_id < 0 ? 0 :
  schema_id > max_schema ? 0 : 1;

/// Verify deterministic monotonic effect authority epoch progression.
fn eb7_5_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched declared-vs-checked effect authority digests.
fn eb7_5_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-EFFECT-DECLARED-CHECKED-SCHEMA contract checks.
effect(pure) fn main() -> int =
  eb7_5_valid(1, 0, 4) != 1 ? 1 :
  eb7_5_valid(0, 1, 4) != 0 ? 2 :
  eb7_5_valid(1, 5, 4) != 0 ? 3 :
  eb7_5_step_ok(2, 4) != 1 ? 4 :
  eb7_5_step_ok(4, 4) != 0 ? 5 :
  eb7_5_match_ok(23, 23, 1) != 1 ? 6 :
  eb7_5_match_ok(23, 24, 1) != 0 ? 7 :
  0;
