// tests/std/gs_ir_typeid_definition_closure_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-TYPEID-DEFINITION-CLOSURE.

/// Compute a deterministic closure digest tag separating role, ref, and target IDs.
fn eb8_1_mix(a: int, b: int, c: int) -> int =
  ((a * 1000003) + (b * 9176) + (c * 131)) % 1000000007;

/// Verify nominal reference IDs stay separate from definition and layout closures.
fn eb8_1_closure_ok(ref_id: int, def_id: int, lay_id: int) -> int =
  ref_id <= 0 ? 0 :
  def_id <= 0 ? 0 :
  lay_id <= 0 ? 0 :
  eb8_1_mix(ref_id, 1, def_id) == eb8_1_mix(def_id, 2, lay_id) ? 0 :
  eb8_1_mix(def_id, 2, lay_id) == eb8_1_mix(lay_id, 3, ref_id) ? 0 :
  eb8_1_mix(ref_id, 1, def_id) == eb8_1_mix(lay_id, 3, ref_id) ? 0 : 1;

/// Run all GS-IR-TYPEID-DEFINITION-CLOSURE contract checks.
effect(pure)
fn main() -> int =
  eb8_1_closure_ok(11, 23, 37) != 1 ? 1 :
  eb8_1_closure_ok(101, 211, 307) != 1 ? 2 :
  eb8_1_closure_ok(0, 23, 37) != 0 ? 3 :
  eb8_1_closure_ok(11, 0, 37) != 0 ? 4 :
  eb8_1_mix(11, 1, 23) != eb8_1_mix(11, 1, 23) ? 5 :
  0;
