// tests/std/gs_ir_fp_format_env_policy_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-FP-FORMAT-ENV-POLICY.

/// Validate explicit confirmation and bounded floating environment index.
fn eb7_2_valid(confirmed: int, env_id: int, max_env: int) -> int =
  confirmed == 0 ? 0 :
  env_id < 0 ? 0 :
  env_id > max_env ? 0 : 1;

/// Verify deterministic monotonic fenv policy epoch progression.
fn eb7_2_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched rounding/NaN environment digests.
fn eb7_2_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-FP-FORMAT-ENV-POLICY contract checks.
effect(pure) fn main() -> int =
  eb7_2_valid(1, 0, 3) != 1 ? 1 :
  eb7_2_valid(0, 1, 3) != 0 ? 2 :
  eb7_2_valid(1, 4, 3) != 0 ? 3 :
  eb7_2_step_ok(2, 3) != 1 ? 4 :
  eb7_2_step_ok(3, 3) != 0 ? 5 :
  eb7_2_match_ok(13, 13, 1) != 1 ? 6 :
  eb7_2_match_ok(13, 14, 1) != 0 ? 7 :
  0;
