// tests/std/gs_qa_ordinary_tool_build_reuse_equivalence_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.

/// Validate explicit enablement and bounded contract index for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.
fn eb17_2_valid(enabled: int, idx: int, max_idx: int) -> int =
  enabled == 0 ? 0 :
  idx < 0 ? 0 :
  idx > max_idx ? 0 : 1;

/// Verify deterministic monotonic progression for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.
fn eb17_2_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject mismatched or unconfirmed receipt tags for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.
fn eb17_2_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE contract verification checks.
effect(pure) fn main() -> int =
  eb17_2_valid(1, 0, 4) != 1 ? 1 :
  eb17_2_valid(0, 1, 4) != 0 ? 2 :
  eb17_2_valid(1, 5, 4) != 0 ? 3 :
  eb17_2_step_ok(1, 2) != 1 ? 4 :
  eb17_2_step_ok(3, 3) != 0 ? 5 :
  eb17_2_match_ok(17, 17, 1) != 1 ? 6 :
  eb17_2_match_ok(17, 18, 1) != 0 ? 7 :
  eb17_2_match_ok(17, 17, 0) != 0 ? 8 : 0;
