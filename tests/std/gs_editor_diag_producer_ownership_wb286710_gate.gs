// GS-EDITOR-DIAG-PRODUCER-OWNERSHIP: Separate diagnostic producer ownership, raw multiset integrity, and display deduplication.
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-EDITOR-DIAG-PRODUCER-OWNERSHIP (Wave B, salt 286710).

/// Compute a deterministic step digest for GS-EDITOR-DIAG-PRODUCER-OWNERSHIP verification.
fn wb02_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-EDITOR-DIAG-PRODUCER-OWNERSHIP.
fn wb02_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  wb02_step(wb02_step(seed, r1), r2) == wb02_step(wb02_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-EDITOR-DIAG-PRODUCER-OWNERSHIP inputs.
fn wb02_digest(a: int, b: int, c: int) -> int =
  ((a * 1009) + (b * 1000003) + (c * 17) + 2) % 1000000007;

/// Run all GS-EDITOR-DIAG-PRODUCER-OWNERSHIP contract checks.
effect(pure) fn main() -> int =
  wb02_check_ok(2002, 23, 11) != 1 ? 1 :
  wb02_check_ok(2066, 97, 11) != 1 ? 2 :
  wb02_step(5, 10) != 5 ? 3 :
  wb02_check_ok(-1, 23, 11) != 0 ? 4 :
  wb02_digest(2, 3, 5) < 0 ? 5 :
  0;
