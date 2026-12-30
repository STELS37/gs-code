// tests/std/gs_ir_opt_scalar_semantics_policy_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-OPT-SCALAR-SEMANTICS-POLICY.

/// Validate explicit confirmation and bounded scalar policy index.
fn eb7_1_valid(confirmed: int, policy_id: int, max_policy: int) -> int =
  confirmed == 0 ? 0 :
  policy_id < 0 ? 0 :
  policy_id > max_policy ? 0 : 1;

/// Verify deterministic monotonic scalar policy epoch progression.
fn eb7_1_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched width/signedness/overflow policy digests.
fn eb7_1_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-OPT-SCALAR-SEMANTICS-POLICY contract checks.
effect(pure)
fn main() -> int =
  eb7_1_valid(1, 0, 4) != 1 ? 1 :
  eb7_1_valid(0, 1, 4) != 0 ? 2 :
  eb7_1_valid(1, 5, 4) != 0 ? 3 :
  eb7_1_step_ok(1, 2) != 1 ? 4 :
  eb7_1_step_ok(2, 2) != 0 ? 5 :
  eb7_1_match_ok(11, 11, 1) != 1 ? 6 :
  eb7_1_match_ok(11, 12, 1) != 0 ? 7 :
  0;
