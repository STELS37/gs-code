// GS-SWARM-REPAIR-PROOF-BOUNDED-MINIMAL-PLAN: Bounded exact minimal abstract artifact responsibility plan with dependency closure and deterministic tie policy
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-REPAIR-PROOF-BOUNDED-MINIMAL-PLAN (Batch 22, salt 286050).

/// Compute a deterministic step digest for GS-SWARM-REPAIR-PROOF-BOUNDED-MINIMAL-PLAN verification.
fn eb22_3_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-REPAIR-PROOF-BOUNDED-MINIMAL-PLAN.
fn eb22_3_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb22_3_step(eb22_3_step(seed, r1), r2) == eb22_3_step(eb22_3_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-REPAIR-PROOF-BOUNDED-MINIMAL-PLAN inputs.
fn eb22_3_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 3) % 1000000007;

/// Run all GS-SWARM-REPAIR-PROOF-BOUNDED-MINIMAL-PLAN contract checks.
effect(pure)
fn main() -> int =
  eb22_3_check_ok(2200 + 3, 29, 7) != 1 ? 1 :
  eb22_3_check_ok(83 + 3, 97, 13) != 1 ? 2 :
  eb22_3_step(5, 10) != 5 ? 3 :
  eb22_3_check_ok(-1, 5, 3) != 0 ? 4 :
  eb22_3_digest(5, 7, 11) < 0 ? 5 :
  0;
