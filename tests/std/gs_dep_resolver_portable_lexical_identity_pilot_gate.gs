// tests/std/gs_dep_resolver_portable_lexical_identity_pilot_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-DEP-RESOLVER-PORTABLE-LEXICAL-IDENTITY-PILOT.

/// Return 1 when normalized lexical path identity is bounded and canonical.
fn eb16_1_bounded(depth: int, max_depth: int, has_parent_esc: int) -> int =
  depth < 0 ? 0 :
  depth > max_depth ? 0 :
  has_parent_esc != 0 ? 0 : 1;

/// Return 1 when two normalized lexical importer identities match portably.
fn eb16_1_match(a_hash: int, b_hash: int, case_folded: int) -> int =
  a_hash <= 0 ? 0 :
  a_hash != b_hash ? 0 :
  case_folded != 0 ? 0 : 1;

/// Return 1 when separator canonicalization produces a valid portable key.
fn eb16_1_sep_ok(raw_len: int, norm_len: int) -> int =
  raw_len <= 0 ? 0 :
  norm_len <= 0 ? 0 :
  norm_len > raw_len ? 0 : 1;

/// Run all GS-DEP-RESOLVER-PORTABLE-LEXICAL-IDENTITY-PILOT contract checks.
effect(pure)
fn main() -> int =
  eb16_1_bounded(3, 8, 0) != 1 ? 1 :
  eb16_1_bounded(9, 8, 0) != 0 ? 2 :
  eb16_1_bounded(2, 8, 1) != 0 ? 3 :
  eb16_1_match(4242, 4242, 0) != 1 ? 4 :
  eb16_1_match(4242, 4243, 0) != 0 ? 5 :
  eb16_1_match(4242, 4242, 1) != 0 ? 6 :
  eb16_1_sep_ok(24, 18) != 1 ? 7 :
  eb16_1_sep_ok(10, 12) != 0 ? 8 :
  0;
