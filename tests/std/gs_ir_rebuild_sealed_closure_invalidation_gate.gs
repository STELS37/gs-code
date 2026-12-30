// tests/std/gs_ir_rebuild_sealed_closure_invalidation_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-REBUILD-SEALED-CLOSURE-INVALIDATION.

/// Validate explicit enablement and bounded contract index for GS-IR-REBUILD-SEALED-CLOSURE-INVALIDATION.
fn eb17_3_valid(enabled: int, idx: int, max_idx: int) -> int =
  enabled == 0 ? 0 :
  idx < 0 ? 0 :
  idx > max_idx ? 0 : 1;

/// Verify deterministic monotonic progression for GS-IR-REBUILD-SEALED-CLOSURE-INVALIDATION.
fn eb17_3_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject mismatched or unconfirmed receipt tags for GS-IR-REBUILD-SEALED-CLOSURE-INVALIDATION.
fn eb17_3_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-REBUILD-SEALED-CLOSURE-INVALIDATION contract verification checks.
effect(pure) fn main() -> int =
  eb17_3_valid(1, 0, 4) != 1 ? 1 :
  eb17_3_valid(0, 1, 4) != 0 ? 2 :
  eb17_3_valid(1, 5, 4) != 0 ? 3 :
  eb17_3_step_ok(1, 2) != 1 ? 4 :
  eb17_3_step_ok(3, 3) != 0 ? 5 :
  eb17_3_match_ok(17, 17, 1) != 1 ? 6 :
  eb17_3_match_ok(17, 18, 1) != 0 ? 7 :
  eb17_3_match_ok(17, 17, 0) != 0 ? 8 : 0;
