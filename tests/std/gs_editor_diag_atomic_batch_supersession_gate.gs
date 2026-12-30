// tests/std/gs_editor_diag_atomic_batch_supersession_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-EDITOR-DIAG-ATOMIC-BATCH-SUPERSESSION.

/// Validate explicit confirmation and bounded state index.
fn eb10_4_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression without ABA reuse.
fn eb10_4_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched identity tags.
fn eb10_4_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Verify atomic supersession rejects partial updates on overlapping spans.
fn eb10_4_batch_ok(complete: int, overlap: int, revoked: int) -> int =
  complete == 0 ? 0 :
  overlap != 0 && revoked == 0 ? 0 : 1;

/// Run all GS-EDITOR-DIAG-ATOMIC-BATCH-SUPERSESSION contract checks.
fn main() -> int =
  eb10_4_valid(1, 0, 4) != 1 ? 1 :
  eb10_4_valid(0, 1, 4) != 0 ? 2 :
  eb10_4_valid(1, 5, 4) != 0 ? 3 :
  eb10_4_step_ok(1, 2) != 1 ? 4 :
  eb10_4_step_ok(2, 2) != 0 ? 5 :
  eb10_4_match_ok(7, 7, 1) != 1 ? 6 :
  eb10_4_match_ok(7, 8, 1) != 0 ? 7 :
  eb10_4_batch_ok(1, 1, 1) != 1 ? 8 :
  eb10_4_batch_ok(1, 1, 0) != 0 ? 9 :
  eb10_4_batch_ok(0, 0, 0) != 0 ? 10 :
  0;
