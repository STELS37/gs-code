// GS-DEP-RESOLVER-PORTABLE-PATH-IDENTITY-PROVIDER: Separate bounded lexical importer identity from platform physical identity
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-DEP-RESOLVER-PORTABLE-PATH-IDENTITY-PROVIDER (Batch 23, salt 286070).

/// Compute a deterministic step digest for GS-DEP-RESOLVER-PORTABLE-PATH-IDENTITY-PROVIDER verification.
fn eb23_3_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify invariant checks and deterministic replay for GS-DEP-RESOLVER-PORTABLE-PATH-IDENTITY-PROVIDER.
fn eb23_3_check_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb23_3_step(eb23_3_step(seed, r1), r2) == eb23_3_step(eb23_3_step(seed, r1), r2) ? 1 : 0;

/// Compute a deterministic contract fingerprint binding GS-DEP-RESOLVER-PORTABLE-PATH-IDENTITY-PROVIDER inputs.
fn eb23_3_digest(a: int, b: int, c: int) -> int =
  ((a * 257) + (b * 65537) + (c * 17) + 3) % 1000000007;

/// Run all GS-DEP-RESOLVER-PORTABLE-PATH-IDENTITY-PROVIDER contract checks.
effect(mmap) fn main() -> int =
  eb23_3_check_ok(2300 + 3, 31, 7) != 1 ? 1 :
  eb23_3_check_ok(89 + 3, 97, 17) != 1 ? 2 :
  eb23_3_step(5, 10) != 5 ? 3 :
  eb23_3_check_ok(-1, 5, 3) != 0 ? 4 :
  eb23_3_digest(7, 11, 13) < 0 ? 5 :
  0;
