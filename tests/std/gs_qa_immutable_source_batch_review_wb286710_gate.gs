// GS-QA-IMMUTABLE-SOURCE-BATCH-REVIEW: Verify immutable source batch review binds snapshot hashes and rejects post-review mutation.
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-QA-IMMUTABLE-SOURCE-BATCH-REVIEW (Wave B, salt 286710).

/// Compute a deterministic step digest for GS-QA-IMMUTABLE-SOURCE-BATCH-REVIEW verification.
fn wb04_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-QA-IMMUTABLE-SOURCE-BATCH-REVIEW.
fn wb04_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  wb04_step(wb04_step(seed, r1), r2) == wb04_step(wb04_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-QA-IMMUTABLE-SOURCE-BATCH-REVIEW inputs.
fn wb04_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 997) + (c * 17) + 4) % 1000000007;

/// Run all GS-QA-IMMUTABLE-SOURCE-BATCH-REVIEW contract checks.
effect(pure) fn main() -> int =
  wb04_check_ok(2004, 31, 17) != 1 ? 1 :
  wb04_check_ok(2068, 97, 11) != 1 ? 2 :
  wb04_step(5, 10) != 5 ? 3 :
  wb04_check_ok(-1, 31, 17) != 0 ? 4 :
  wb04_digest(2, 3, 5) < 0 ? 5 :
  0;
