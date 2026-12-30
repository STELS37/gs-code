// tests/std/gs_ir_abi_pinned_layout_receipt_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-ABI-PINNED-LAYOUT-RECEIPT.

/// Validate non-zero compiler schema, target, and type identity binding.
fn eb5_4_bind_ok(schema_v: int, target_id: int, type_id: int, confirmed: int) -> int =
  confirmed == 0 ? 0 :
  schema_v <= 0 ? 0 :
  target_id <= 0 ? 0 :
  type_id <= 0 ? 0 : 1;

/// Require size alignment consistency and bounded physical footprint.
fn eb5_4_layout_ok(size_b: int, align_b: int, max_b: int) -> int =
  size_b < 0 ? 0 :
  align_b <= 0 ? 0 :
  size_b > max_b ? 0 :
  size_b % align_b == 0 ? 1 : 0;

/// Reject mismatched receipt digest tags.
fn eb5_4_digest_ok(exp_tag: int, got_tag: int) -> int =
  exp_tag > 0 && exp_tag == got_tag ? 1 : 0;

/// Run all GS-IR-ABI-PINNED-LAYOUT-RECEIPT contract checks.
effect(pure) fn main() -> int =
  eb5_4_bind_ok(1, 3, 9, 1) != 1 ? 1 :
  eb5_4_bind_ok(1, 3, 9, 0) != 0 ? 2 :
  eb5_4_layout_ok(16, 8, 64) != 1 ? 3 :
  eb5_4_layout_ok(18, 8, 64) != 0 ? 4 :
  eb5_4_layout_ok(128, 8, 64) != 0 ? 5 :
  eb5_4_digest_ok(77, 77) != 1 ? 6 :
  eb5_4_digest_ok(77, 78) != 0 ? 7 :
  0;
