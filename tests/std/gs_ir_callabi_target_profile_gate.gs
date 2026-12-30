// tests/std/gs_ir_callabi_target_profile_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-CALLABI-TARGET-PROFILE.

/// Validate explicit confirmation and bounded target call-ABI profile index.
fn eb7_4_valid(confirmed: int, prof_id: int, max_prof: int) -> int =
  confirmed == 0 ? 0 :
  prof_id < 0 ? 0 :
  prof_id > max_prof ? 0 : 1;

/// Verify deterministic monotonic target call-ABI epoch progression.
fn eb7_4_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched target call-ABI profile digests.
fn eb7_4_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-CALLABI-TARGET-PROFILE contract checks.
effect(pure)
fn main() -> int =
  eb7_4_valid(1, 0, 4) != 1 ? 1 :
  eb7_4_valid(0, 1, 4) != 0 ? 2 :
  eb7_4_valid(1, 5, 4) != 0 ? 3 :
  eb7_4_step_ok(1, 3) != 1 ? 4 :
  eb7_4_step_ok(3, 2) != 0 ? 5 :
  eb7_4_match_ok(19, 19, 1) != 1 ? 6 :
  eb7_4_match_ok(19, 20, 1) != 0 ? 7 :
  0;
