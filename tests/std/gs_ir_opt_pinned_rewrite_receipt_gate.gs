// tests/std/gs_ir_opt_pinned_rewrite_receipt_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-OPT-PINNED-REWRITE-RECEIPT.

/// Validate explicit confirmation and bounded state index.
fn eb12_4_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression.
fn eb12_4_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched identity tags.
fn eb12_4_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-OPT-PINNED-REWRITE-RECEIPT contract checks.
effect(pure)
fn main() -> int =
  eb12_4_valid(1, 0, 4) != 1 ? 1 :
  eb12_4_valid(0, 1, 4) != 0 ? 2 :
  eb12_4_valid(1, 5, 4) != 0 ? 3 :
  eb12_4_step_ok(1, 2) != 1 ? 4 :
  eb12_4_step_ok(2, 2) != 0 ? 5 :
  eb12_4_match_ok(7, 7, 1) != 1 ? 6 :
  eb12_4_match_ok(7, 8, 1) != 0 ? 7 :
  0;
