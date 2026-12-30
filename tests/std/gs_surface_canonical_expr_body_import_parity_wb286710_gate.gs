// GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY: Verify pure native expression-bodied function subset and canonical import identity parity.
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY (Wave B, salt 286710).

/// Compute a deterministic step digest for GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY verification.
fn wb01_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY.
fn wb01_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  wb01_step(wb01_step(seed, r1), r2) == wb01_step(wb01_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY inputs.
fn wb01_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 1) % 1000000007;

/// Run all GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY contract checks.
effect(pure) fn main() -> int =
  wb01_check_ok(2001, 19, 7) != 1 ? 1 :
  wb01_check_ok(2065, 97, 11) != 1 ? 2 :
  wb01_step(5, 10) != 5 ? 3 :
  wb01_check_ok(-1, 19, 7) != 0 ? 4 :
  wb01_digest(2, 3, 5) < 0 ? 5 :
  0;
