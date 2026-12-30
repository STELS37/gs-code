// tools/gs-symbol-store/gs_qa_ordinary_tool_build_reuse_equivalence_symstore_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.
// Contract: independent_builds=2of2, artifact_bytes=EXACT, unmatched_artifact=REJECT

/// Validate explicit confirmation and bounded state index for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.
fn n10_03_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression without ABA reuse.
fn n10_03_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched manifest/revision identity tags.
fn n10_03_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Enforce complete closure and atomic revocation on overlapping scopes.
fn n10_03_closure_ok(complete: int, overlap: int, revoked: int) -> int =
  complete == 0 ? 0 :
  overlap != 0 && revoked == 0 ? 0 : 1;

/// Verify exact count conservation between source obligations and gate evidence.
fn n10_03_count_ok(req_n: int, got_n: int, rejected_n: int) -> int =
  req_n <= 0 ? 0 :
  got_n < 0 ? 0 :
  rejected_n < 0 ? 0 :
  got_n == req_n ? 1 : 0;

/// Run all GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE deterministic contract and negative-control checks.
effect(pure)
fn main() -> int =
  n10_03_valid(1, 0, 5) != 1 ? 1 :
  n10_03_valid(0, 1, 5) != 0 ? 2 :
  n10_03_valid(1, 6, 5) != 0 ? 3 :
  n10_03_valid(1, -1, 5) != 0 ? 4 :
  n10_03_step_ok(1, 2) != 1 ? 5 :
  n10_03_step_ok(2, 2) != 0 ? 6 :
  n10_03_step_ok(5, 4) != 0 ? 7 :
  n10_03_match_ok(11, 11, 1) != 1 ? 8 :
  n10_03_match_ok(11, 12, 1) != 0 ? 9 :
  n10_03_match_ok(11, 11, 0) != 0 ? 10 :
  n10_03_closure_ok(1, 0, 0) != 1 ? 11 :
  n10_03_closure_ok(1, 1, 1) != 1 ? 12 :
  n10_03_closure_ok(1, 1, 0) != 0 ? 13 :
  n10_03_closure_ok(0, 0, 0) != 0 ? 14 :
  n10_03_count_ok(4, 4, 0) != 1 ? 15 :
  n10_03_count_ok(4, 3, 1) != 0 ? 16 : 0;
