// tests/std/gs_ir_effect_read_closure_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-EFFECT-READ-CLOSURE.

/// Merge caller and callee effect bitmasks when both are resolved.
fn irerc_merge_effects(caller_fx: int, callee_fx: int, unknown_bit: int) -> int =
  ((caller_fx | callee_fx) & unknown_bit) != 0 ? unknown_bit : (caller_fx | callee_fx);

/// Accept effect closure only when resolved, non-unknown, and bounded.
fn irerc_closure_ok(mask: int, unknown_bit: int, steps: int, max_steps: int) -> int =
  (mask & unknown_bit) != 0 ? 0 :
  steps <= max_steps ? 1 : 0;

/// Preserve recursive SCC marker bit during closure fixpoint merge.
fn irerc_scc_mark(mask: int, scc_bit: int, in_scc: int) -> int =
  in_scc != 0 ? (mask | scc_bit) : mask;

/// Verify unknown effects are explicitly rejected and never silently dropped.
fn irerc_test_unknown_reject() -> int =
  irerc_merge_effects(3, 128, 128) != 128 ? 1 :
  irerc_merge_effects(128, 4, 128) != 128 ? 2 :
  irerc_closure_ok(128, 128, 1, 8) != 0 ? 3 :
  irerc_closure_ok(7, 128, 9, 8) != 0 ? 4 :
  0;

/// Verify exact ordered merge and explicit recursive SCC retention.
fn irerc_test_resolved_closure() -> int =
  irerc_merge_effects(1, 6, 128) != 7 ? 5 :
  irerc_closure_ok(7, 128, 4, 8) != 1 ? 6 :
  irerc_scc_mark(7, 64, 1) != 71 ? 7 :
  irerc_scc_mark(7, 64, 0) != 7 ? 8 :
  0;

/// Run all GS-IR-EFFECT-READ-CLOSURE gate checks.
effect(pure) fn main() -> int =
  let r1 = irerc_test_unknown_reject();
  r1 != 0 ? r1 :
  irerc_test_resolved_closure();
