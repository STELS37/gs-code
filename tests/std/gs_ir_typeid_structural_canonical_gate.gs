// tests/std/gs_ir_typeid_structural_canonical_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-TYPEID-STRUCTURAL-CANONICAL.

/// Combine tag and two ordered structural field ids into a canonical key.
fn irtsc_pair_key(kind_tag: int, f0_id: int, f1_id: int) -> int =
  (kind_tag * 65537) + (f0_id * 257) + f1_id;

/// Check canonical type id equality requires same nominal tag and structural key.
fn irtsc_same_type(tag_a: int, key_a: int, tag_b: int, key_b: int) -> int =
  tag_a == tag_b && key_a == key_b ? 1 : 0;

/// Verify ordered labelled structural identity rejects reordered fields.
fn irtsc_test_order_sensitivity() -> int =
  let k1 = irtsc_pair_key(1, 10, 20);
  let k2 = irtsc_pair_key(1, 20, 10);
  let k3 = irtsc_pair_key(1, 10, 20);
  k1 == k2 ? 1 :
  irtsc_same_type(1, k1, 1, k3) != 1 ? 2 :
  irtsc_same_type(1, k1, 1, k2) != 0 ? 3 :
  0;

/// Verify nominal tag distinction prevents accidental structural aliasing.
fn irtsc_test_nominal_sep() -> int =
  let k = irtsc_pair_key(2, 5, 7);
  irtsc_same_type(1, k, 2, k) != 0 ? 4 :
  irtsc_same_type(2, k, 2, k) != 1 ? 5 :
  0;

/// Run all GS-IR-TYPEID-STRUCTURAL-CANONICAL gate checks.
effect(pure) fn main() -> int =
  let r1 = irtsc_test_order_sensitivity();
  r1 != 0 ? r1 :
  irtsc_test_nominal_sep();
