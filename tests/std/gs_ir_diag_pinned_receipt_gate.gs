// tests/std/gs_ir_diag_pinned_receipt_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-DIAG-PINNED-RECEIPT.

/// Validate explicit confirmation and bounded diagnostic receipt index.
fn eb7_3_valid(confirmed: int, rcpt_id: int, max_rcpt: int) -> int =
  confirmed == 0 ? 0 :
  rcpt_id < 0 ? 0 :
  rcpt_id > max_rcpt ? 0 : 1;

/// Verify deterministic monotonic diagnostic provenance revision progression.
fn eb7_3_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or forged pinned diagnostic provenance digests.
fn eb7_3_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Run all GS-IR-DIAG-PINNED-RECEIPT contract checks.
effect(pure)
fn main() -> int =
  eb7_3_valid(1, 0, 5) != 1 ? 1 :
  eb7_3_valid(0, 2, 5) != 0 ? 2 :
  eb7_3_valid(1, 6, 5) != 0 ? 3 :
  eb7_3_step_ok(4, 5) != 1 ? 4 :
  eb7_3_step_ok(5, 5) != 0 ? 5 :
  eb7_3_match_ok(17, 17, 1) != 1 ? 6 :
  eb7_3_match_ok(17, 18, 1) != 0 ? 7 :
  0;
