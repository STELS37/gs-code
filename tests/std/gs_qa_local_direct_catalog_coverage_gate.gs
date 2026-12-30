// tests/std/gs_qa_local_direct_catalog_coverage_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-QA-LOCAL-DIRECT-CATALOG-COVERAGE.

/// Evaluate catalog recipe completeness, prereq closure, and exact receipt flag.
fn qacc_recipe_ok(need_mask: int, have_mask: int, prereq_ok: int, receipt_ok: int, mapped: int) -> int =
  mapped == 0 ? 0 :
  prereq_ok == 0 ? 0 :
  receipt_ok == 0 ? 0 :
  (need_mask & have_mask) != need_mask ? 0 :
  1;

/// Verify complete mapped recipes pass and omissions or unmapped items hold.
fn main() -> int =
  qacc_recipe_ok(15, 15, 1, 1, 1) != 1 ? 1 :
  qacc_recipe_ok(15, 11, 1, 1, 1) != 0 ? 2 :
  qacc_recipe_ok(15, 15, 0, 1, 1) != 0 ? 3 :
  qacc_recipe_ok(15, 15, 1, 0, 1) != 0 ? 4 :
  qacc_recipe_ok(15, 15, 1, 1, 0) != 0 ? 5 :
  0;
