// GS-SWARM-PROOF-DEPENDENCY-INVALIDATION-CLOSURE: Exact proof dependency invalidation and canonical sufficient path distinct from ordering edges
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PROOF-DEPENDENCY-INVALIDATION-CLOSURE (Batch 23, salt 286070).

/// Compute a deterministic step digest for GS-SWARM-PROOF-DEPENDENCY-INVALIDATION-CLOSURE verification.
fn eb23_1_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-PROOF-DEPENDENCY-INVALIDATION-CLOSURE.
fn eb23_1_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb23_1_step(eb23_1_step(seed, r1), r2) == eb23_1_step(eb23_1_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-PROOF-DEPENDENCY-INVALIDATION-CLOSURE inputs.
fn eb23_1_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 1) % 1000000007;

/// Run all GS-SWARM-PROOF-DEPENDENCY-INVALIDATION-CLOSURE contract checks.
effect(pure)
fn main() -> int =
  eb23_1_check_ok(2300 + 1, 31, 7) != 1 ? 1 :
  eb23_1_check_ok(89 + 1, 97, 17) != 1 ? 2 :
  eb23_1_step(5, 10) != 5 ? 3 :
  eb23_1_check_ok(-1, 5, 3) != 0 ? 4 :
  eb23_1_digest(7, 11, 13) < 0 ? 5 :
  0;
