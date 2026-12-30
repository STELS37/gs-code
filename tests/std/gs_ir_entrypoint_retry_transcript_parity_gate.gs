// tests/std/gs_ir_entrypoint_retry_transcript_parity_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-ENTRYPOINT-RETRY-TRANSCRIPT-PARITY.

/// Validate bounded retry attempt window.
fn eb14_2_valid(attempt: int, max_attempts: int) -> int =
  attempt >= 0 && attempt <= max_attempts ? 1 : 0;

/// Verify transcript checksum parity between runs.
fn eb14_2_parity(run_a: int, run_b: int, confirmed: int) -> int =
  confirmed != 0 && run_a > 0 && run_a == run_b ? 1 : 0;

/// Verify strict sequence advancement on retry.
fn eb14_2_seq_ok(prev_seq: int, next_seq: int) -> int =
  prev_seq >= 0 && next_seq > prev_seq ? 1 : 0;

/// Run all GS-IR-ENTRYPOINT-RETRY-TRANSCRIPT-PARITY contract checks.
effect(pure) fn main() -> int =
  eb14_2_valid(1, 6) != 1 ? 1 :
  eb14_2_valid(7, 6) != 0 ? 2 :
  eb14_2_parity(42, 42, 1) != 1 ? 3 :
  eb14_2_parity(42, 43, 1) != 0 ? 4 :
  eb14_2_parity(42, 42, 0) != 0 ? 5 :
  eb14_2_seq_ok(3, 4) != 1 ? 6 :
  eb14_2_seq_ok(4, 4) != 0 ? 7 :
  0;
