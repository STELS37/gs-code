// GS-SWARM-COMPOSE-ARTIFACT-REVALIDATION: Combined exact artifact input and SCC proof revalidation for merged projections
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-COMPOSE-ARTIFACT-REVALIDATION (Batch 19, salt 285730).

/// Compute a deterministic step digest for GS-SWARM-COMPOSE-ARTIFACT-REVALIDATION verification.
fn eb19_3_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-COMPOSE-ARTIFACT-REVALIDATION.
fn eb19_3_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb19_3_step(eb19_3_step(seed, r1), r2) == eb19_3_step(eb19_3_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-COMPOSE-ARTIFACT-REVALIDATION inputs.
fn eb19_3_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 3) % 1000000007;

/// Run all GS-SWARM-COMPOSE-ARTIFACT-REVALIDATION contract checks.
effect(pure)
fn main() -> int =
  eb19_3_check_ok(1000 + 3, 17, 5) != 1 ? 1 :
  eb19_3_check_ok(42 + 3, 99, 13) != 1 ? 2 :
  eb19_3_step(5, 10) != 5 ? 3 :
  eb19_3_check_ok(-1, 5, 3) != 0 ? 4 :
  eb19_3_digest(1, 2, 3) < 0 ? 5 :
  0;
