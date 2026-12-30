// tests/std/gs_ir_abi_target_profile_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-ABI-TARGET-PROFILE.

/// Validate explicit storage geometry: power-of-two width and align <= word.
fn irabi_geom_ok(word_b: int, ptr_b: int, align_b: int, endian: int) -> int =
  (word_b != 4 && word_b != 8) ? 0 :
  (ptr_b != 4 && ptr_b != 8) ? 0 :
  (align_b < 1 || align_b > word_b) ? 0 :
  (align_b & (align_b - 1)) != 0 ? 0 :
  (endian != 0 && endian != 1) ? 0 : 1;

/// Reject any target ABI profile drift relative to compiler-confirmed tuple.
fn irabi_profile_match(exp_hash: int, got_hash: int, confirmed: int) -> int =
  confirmed == 0 ? 0 :
  exp_hash == got_hash ? 1 : 0;

/// Compute aligned field offset using explicit power-of-two alignment.
fn irabi_align_up(offset: int, align_b: int) -> int =
  (offset + (align_b - 1)) & (0 - align_b);

/// Verify valid and invalid ABI geometry tuples.
fn irabi_test_geometry() -> int =
  irabi_geom_ok(8, 8, 8, 0) != 1 ? 1 :
  irabi_geom_ok(4, 4, 4, 1) != 1 ? 2 :
  irabi_geom_ok(6, 8, 8, 0) != 0 ? 3 :
  irabi_geom_ok(8, 8, 3, 0) != 0 ? 4 :
  irabi_geom_ok(8, 8, 16, 0) != 0 ? 5 :
  0;

/// Verify drift rejection and alignment offset invariants.
fn irabi_test_drift_and_align() -> int =
  irabi_profile_match(42, 42, 1) != 1 ? 6 :
  irabi_profile_match(42, 43, 1) != 0 ? 7 :
  irabi_profile_match(42, 42, 0) != 0 ? 8 :
  irabi_align_up(5, 8) != 8 ? 9 :
  irabi_align_up(8, 8) != 8 ? 10 :
  0;

/// Run all GS-IR-ABI-TARGET-PROFILE gate checks.
effect(pure) fn main() -> int =
  let r1 = irabi_test_geometry();
  r1 != 0 ? r1 :
  irabi_test_drift_and_align();
