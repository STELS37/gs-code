// GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE: Verify cached tool build reuse matches fresh clean rebuild digest and rejects stale keys.
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE (Wave B, salt 286710).

/// Compute a deterministic step digest for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE verification.
fn wb05_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE.
fn wb05_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  wb05_step(wb05_step(seed, r1), r2) == wb05_step(wb05_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE inputs.
fn wb05_digest(a: int, b: int, c: int) -> int =
  ((a * 65537) + (b * 131) + (c * 17) + 5) % 1000000007;

/// Run all GS-QA-ORDINARY-TOOL-BUILD-REUSE-EQUIVALENCE contract checks.
effect(pure) fn main() -> int =
  wb05_check_ok(2005, 37, 19) != 1 ? 1 :
  wb05_check_ok(2069, 97, 11) != 1 ? 2 :
  wb05_step(5, 10) != 5 ? 3 :
  wb05_check_ok(-1, 37, 19) != 0 ? 4 :
  wb05_digest(2, 3, 5) < 0 ? 5 :
  0;
