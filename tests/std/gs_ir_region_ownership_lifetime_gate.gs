// tests/std/gs_ir_region_ownership_lifetime_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-REGION-OWNERSHIP-LIFETIME.

/// Check borrow exclusivity and prohibit active borrows after drop.
fn eb8_4_borrow_ok(shared: int, excl: int, dropped: int) -> int =
  shared < 0 ? 0 :
  excl < 0 ? 0 :
  dropped != 0 ? (shared == 0 && excl == 0 ? 1 : 0) :
  excl > 1 ? 0 :
  excl == 1 && shared > 0 ? 0 : 1;

/// Require child borrow lifetimes to remain nested within parent region lifetime.
fn eb8_4_life_ok(parent_end: int, child_end: int) -> int =
  parent_end < 0 ? 0 :
  child_end < 0 ? 0 :
  child_end <= parent_end ? 1 : 0;

/// Run all GS-IR-REGION-OWNERSHIP-LIFETIME contract checks.
effect(pure) fn main() -> int =
  eb8_4_borrow_ok(2, 0, 0) != 1 ? 1 :
  eb8_4_borrow_ok(0, 1, 0) != 1 ? 2 :
  eb8_4_borrow_ok(1, 1, 0) != 0 ? 3 :
  eb8_4_borrow_ok(1, 0, 1) != 0 ? 4 :
  eb8_4_life_ok(10, 7) != 1 ? 5 :
  eb8_4_life_ok(7, 10) != 0 ? 6 :
  0;
