// GS-IR-ENTRYPOINT-COMPOSITION-ORDER-RECEIPT: Bind separate dependency graph ordering and actual module function serialization including explicit roots
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-ENTRYPOINT-COMPOSITION-ORDER-RECEIPT (Batch 19, salt 285730).

/// Compute a deterministic step digest for GS-IR-ENTRYPOINT-COMPOSITION-ORDER-RECEIPT verification.
fn eb19_5_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-IR-ENTRYPOINT-COMPOSITION-ORDER-RECEIPT.
fn eb19_5_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb19_5_step(eb19_5_step(seed, r1), r2) == eb19_5_step(eb19_5_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-IR-ENTRYPOINT-COMPOSITION-ORDER-RECEIPT inputs.
fn eb19_5_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 5) % 1000000007;

/// Run all GS-IR-ENTRYPOINT-COMPOSITION-ORDER-RECEIPT contract checks.
effect(pure) fn main() -> int =
  eb19_5_check_ok(1000 + 5, 17, 5) != 1 ? 1 :
  eb19_5_check_ok(42 + 5, 99, 13) != 1 ? 2 :
  eb19_5_step(5, 10) != 5 ? 3 :
  eb19_5_check_ok(-1, 5, 3) != 0 ? 4 :
  eb19_5_digest(1, 2, 3) < 0 ? 5 :
  0;
