// tests/std/gs_evolve_contract_gate.gs — Gate test for integration/evolution-core/gs_evolve_contract.gs
// Pure-GS, zero-libc, zero-heap, strict W^X.

import "integration/evolution-core/gs_evolve_contract.gs";

/// Verify ARCH-5a cycle, guard, lifecycle, and review-queue selftests.
fn gecg_test_selftests() -> int =
  ev_selftest_classes() != 0 ? 1 :
  ev_selftest_guards() != 0 ? 2 :
  ev_selftest_lifecycle() != 0 ? 3 :
  ev_selftest_review_queue() != 0 ? 4 :
  evolve_contract_eval(0, 0, 0, 0, 0, 0) != 0 ? 5 :
  0;

/// Verify evolve_contract_eval dispatch for lifecycle, pin, and review-queue modes.
fn gecg_test_dispatch() -> int =
  evolve_contract_eval(3, 0, 1, 0, 0, 0) != 0 ? 6 :
  evolve_contract_eval(3, 0, 5, 0, 0, 0) != 209 ? 7 :
  evolve_contract_eval(4, 1, 3, 1, 1, 0) != 0 ? 8 :
  evolve_contract_eval(4, 3, 2, 1, 3, 0) != 210 ? 9 :
  evolve_contract_eval(6, 0, 1, 0, 0, 0) != 0 ? 10 :
  evolve_contract_eval(6, 1, 2, 0, 0, 0) != 0 ? 11 :
  evolve_contract_eval(6, 1, 8, 0, 0, 0) != 0 ? 12 :
  evolve_contract_eval(6, 0, 2, 0, 0, 0) != 209 ? 13 :
  0;

/// Run all evolution contract and review-queue gate checks.
effect(pure) fn main() -> int =
  let r1 = gecg_test_selftests();
  r1 != 0 ? r1 :
  gecg_test_dispatch();
