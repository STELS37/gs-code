// tests/std/gs_dx_educational_suggestion_boundary_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-DX-EDUCATIONAL-SUGGESTION-BOUNDARY.

/// Return 1 when auto-apply is permitted only for proven compiler fixes.
fn eb16_3_auto_apply_ok(is_proven_fix: int, auto_apply: int) -> int =
  auto_apply == 0 ? 1 : (is_proven_fix == 1 ? 1 : 0);

/// Return 1 when educational suggestion carries explicit non-fix tag.
fn eb16_3_hint_tagged(is_hint: int, tagged_non_fix: int) -> int =
  is_hint == 0 ? 1 : (tagged_non_fix == 1 ? 1 : 0);

/// Return 1 when proof digest is present for proven fix tier.
fn eb16_3_tier_ok(tier: int, proof_digest: int) -> int =
  tier == 0 ? 1 : (tier == 1 ? (proof_digest > 0 ? 1 : 0) : 0);

/// Run all GS-DX-EDUCATIONAL-SUGGESTION-BOUNDARY contract checks.
effect(pure) fn main() -> int =
  eb16_3_auto_apply_ok(1, 1) != 1 ? 1 :
  eb16_3_auto_apply_ok(0, 1) != 0 ? 2 :
  eb16_3_auto_apply_ok(0, 0) != 1 ? 3 :
  eb16_3_hint_tagged(1, 1) != 1 ? 4 :
  eb16_3_hint_tagged(1, 0) != 0 ? 5 :
  eb16_3_tier_ok(1, 888) != 1 ? 6 :
  eb16_3_tier_ok(1, 0) != 0 ? 7 :
  eb16_3_tier_ok(0, 0) != 1 ? 8 :
  0;
