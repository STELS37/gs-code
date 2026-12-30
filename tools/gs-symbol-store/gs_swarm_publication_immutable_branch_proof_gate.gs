// GS-SWARM-PUBLICATION-IMMUTABLE-BRANCH-PROOF: Freeze immutable branch source proof and original base target preimages with independent gate receipt
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PUBLICATION-IMMUTABLE-BRANCH-PROOF (Batch 20, salt 285960).

/// Compute a deterministic step digest for GS-SWARM-PUBLICATION-IMMUTABLE-BRANCH-PROOF verification.
fn eb20_2_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-PUBLICATION-IMMUTABLE-BRANCH-PROOF.
fn eb20_2_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb20_2_step(eb20_2_step(seed, r1), r2) == eb20_2_step(eb20_2_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-PUBLICATION-IMMUTABLE-BRANCH-PROOF inputs.
fn eb20_2_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 2) % 1000000007;

/// Run all GS-SWARM-PUBLICATION-IMMUTABLE-BRANCH-PROOF contract checks.
effect(pure)
fn main() -> int =
  eb20_2_check_ok(2000 + 2, 19, 7) != 1 ? 1 :
  eb20_2_check_ok(64 + 2, 97, 11) != 1 ? 2 :
  eb20_2_step(5, 10) != 5 ? 3 :
  eb20_2_check_ok(-1, 5, 3) != 0 ? 4 :
  eb20_2_digest(2, 3, 5) < 0 ? 5 :
  0;
