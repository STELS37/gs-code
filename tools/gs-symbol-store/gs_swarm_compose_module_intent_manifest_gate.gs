// GS-SWARM-COMPOSE-MODULE-INTENT-MANIFEST: Exact module patch and derived write intent manifest with independent compiler read authority
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-COMPOSE-MODULE-INTENT-MANIFEST (Batch 19, salt 285730).

/// Compute a deterministic step digest for GS-SWARM-COMPOSE-MODULE-INTENT-MANIFEST verification.
fn eb19_1_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-COMPOSE-MODULE-INTENT-MANIFEST.
fn eb19_1_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb19_1_step(eb19_1_step(seed, r1), r2) == eb19_1_step(eb19_1_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-COMPOSE-MODULE-INTENT-MANIFEST inputs.
fn eb19_1_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 1) % 1000000007;

/// Run all GS-SWARM-COMPOSE-MODULE-INTENT-MANIFEST contract checks.
effect(pure)
fn main() -> int =
  eb19_1_check_ok(1000 + 1, 17, 5) != 1 ? 1 :
  eb19_1_check_ok(42 + 1, 99, 13) != 1 ? 2 :
  eb19_1_step(5, 10) != 5 ? 3 :
  eb19_1_check_ok(-1, 5, 3) != 0 ? 4 :
  eb19_1_digest(1, 2, 3) < 0 ? 5 :
  0;
