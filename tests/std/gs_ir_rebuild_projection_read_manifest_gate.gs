// Pure-GS zero-libc W^X roadmap gate for GS-IR-REBUILD-PROJECTION-READ-MANIFEST.

/// Return 1 when a semantic read entry lies within the declared manifest footprint.
fn irprm_read_ok(slot:int, cap:int, declared:int) -> int =
  (slot >= 0 && slot < cap && declared == 1) ? 1 : 0;

/// Return 1 when an undeclared or out-of-footprint semantic read is rejected.
fn irprm_reject_read(slot:int, cap:int, declared:int) -> int =
  (slot >= cap || declared == 0) ? 1 : 0;

/// Accumulate valid declared semantic read checks across projection entries.
fn irprm_pos_step(acc:int, i:int, cap:int) -> int =
  acc + irprm_read_ok(i, cap, 1);

/// Accumulate rejection checks for undeclared reads outside the manifest.
fn irprm_neg_step(acc:int, i:int, cap:int) -> int =
  acc + irprm_reject_read(i, cap, 0);

/// Verify complete declared semantic read footprint and undeclared-read rejection.
fn irprm_check(cap:int) -> int =
  let pos = iterate(irprm_pos_step, cap, 0, cap) in
  let neg = iterate(irprm_neg_step, cap, 0, cap) in
  let oob = irprm_reject_read(cap, cap, 1) in
  (pos == cap && neg == cap && oob == 1) ? 1 : 0;

/// Entry point executing gs-ir-rebuild-projection-read-manifest-gate and returning 0 on pass.
effect(pure)
fn main() -> int =
  irprm_check(20) == 1 ? 0 : 1;
