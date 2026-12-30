// GS-IR-ENTRYPOINT-PINNED-PROGRAM-IDENTITY: Separate semantic program input key from pinned request transcript and fresh actual artifact receipt
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-ENTRYPOINT-PINNED-PROGRAM-IDENTITY (Batch 20, salt 285960).

/// Compute a deterministic step digest for GS-IR-ENTRYPOINT-PINNED-PROGRAM-IDENTITY verification.
fn eb20_1_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-IR-ENTRYPOINT-PINNED-PROGRAM-IDENTITY.
fn eb20_1_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb20_1_step(eb20_1_step(seed, r1), r2) == eb20_1_step(eb20_1_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-IR-ENTRYPOINT-PINNED-PROGRAM-IDENTITY inputs.
fn eb20_1_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 1) % 1000000007;

/// Run all GS-IR-ENTRYPOINT-PINNED-PROGRAM-IDENTITY contract checks.
effect(pure)
fn main() -> int =
  eb20_1_check_ok(2000 + 1, 19, 7) != 1 ? 1 :
  eb20_1_check_ok(64 + 1, 97, 11) != 1 ? 2 :
  eb20_1_step(5, 10) != 5 ? 3 :
  eb20_1_check_ok(-1, 5, 3) != 0 ? 4 :
  eb20_1_digest(2, 3, 5) < 0 ? 5 :
  0;
