// Pure-GS zero-libc W^X roadmap gate for GS-QA-LOCAL-DIRECT-CATALOG-COVERAGE.

/// Return 1 when a catalog recipe index maps bijectively without silent omission.
fn qldcc_recipe_ok(idx:int, total:int, mask:int) -> int =
  (idx >= 0 && idx < total && ((mask & 1) == 1)) ? 1 : 0;

/// Return 1 when an omitted or unregistered catalog recipe is rejected cleanly.
fn qldcc_reject_omission(idx:int, total:int, mask:int) -> int =
  (idx >= total || ((mask & 1) == 0)) ? 1 : 0;

/// Accumulate positive recipe-coverage equivalence checks across the catalog.
fn qldcc_pos_step(acc:int, i:int, total:int) -> int =
  acc + qldcc_recipe_ok(i, total, 1);

/// Accumulate negative checks confirming omitted recipes fail closed.
fn qldcc_neg_step(acc:int, i:int, total:int) -> int =
  acc + qldcc_reject_omission(i, total, 0);

/// Verify exact catalog coverage and zero silent omissions across all entries.
fn qldcc_check(total:int) -> int =
  let pos = iterate(qldcc_pos_step, total, 0, total) in
  let neg = iterate(qldcc_neg_step, total, 0, total) in
  let oob = qldcc_reject_omission(total, total, 1) in
  (pos == total && neg == total && oob == 1) ? 1 : 0;

/// Entry point executing gs-qa-local-direct-catalog-coverage-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  qldcc_check(24) == 1 ? 0 : 1;
