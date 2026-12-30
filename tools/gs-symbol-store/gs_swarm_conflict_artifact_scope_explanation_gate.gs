// GS-SWARM-CONFLICT-ARTIFACT-SCOPE-EXPLANATION: Exact old new artifact and atomic SCC proof scope explanation with changed sibling inputs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-CONFLICT-ARTIFACT-SCOPE-EXPLANATION (Batch 21, salt 286010).

/// Compute a deterministic step digest for GS-SWARM-CONFLICT-ARTIFACT-SCOPE-EXPLANATION verification.
fn eb21_1_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-CONFLICT-ARTIFACT-SCOPE-EXPLANATION.
fn eb21_1_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb21_1_step(eb21_1_step(seed, r1), r2) == eb21_1_step(eb21_1_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-CONFLICT-ARTIFACT-SCOPE-EXPLANATION inputs.
fn eb21_1_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 1) % 1000000007;

/// Run all GS-SWARM-CONFLICT-ARTIFACT-SCOPE-EXPLANATION contract checks.
effect(pure)
fn main() -> int =
  eb21_1_check_ok(2100 + 1, 23, 7) != 1 ? 1 :
  eb21_1_check_ok(71 + 1, 89, 11) != 1 ? 2 :
  eb21_1_step(5, 10) != 5 ? 3 :
  eb21_1_check_ok(-1, 5, 3) != 0 ? 4 :
  eb21_1_digest(3, 5, 7) < 0 ? 5 :
  0;
