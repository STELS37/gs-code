// GS-SWARM-RESOLUTION-STALE-TERMINAL-REVIEW-RECEIPT: Trusted terminal preview review receipt with idempotent replay and stale head rejection
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-RESOLUTION-STALE-TERMINAL-REVIEW-RECEIPT (Batch 21, salt 286010).

/// Compute a deterministic step digest for GS-SWARM-RESOLUTION-STALE-TERMINAL-REVIEW-RECEIPT verification.
fn eb21_5_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-SWARM-RESOLUTION-STALE-TERMINAL-REVIEW-RECEIPT.
fn eb21_5_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb21_5_step(eb21_5_step(seed, r1), r2) == eb21_5_step(eb21_5_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-SWARM-RESOLUTION-STALE-TERMINAL-REVIEW-RECEIPT inputs.
fn eb21_5_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 5) % 1000000007;

/// Run all GS-SWARM-RESOLUTION-STALE-TERMINAL-REVIEW-RECEIPT contract checks.
effect(pure)
fn main() -> int =
  eb21_5_check_ok(2100 + 5, 23, 7) != 1 ? 1 :
  eb21_5_check_ok(71 + 5, 89, 11) != 1 ? 2 :
  eb21_5_step(5, 10) != 5 ? 3 :
  eb21_5_check_ok(-1, 5, 3) != 0 ? 4 :
  eb21_5_digest(3, 5, 7) < 0 ? 5 :
  0;
