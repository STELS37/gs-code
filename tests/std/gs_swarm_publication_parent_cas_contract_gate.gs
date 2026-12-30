// tests/std/gs_swarm_publication_parent_cas_contract_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PUBLICATION-PARENT-CAS-CONTRACT.

/// Allow publication only when observed parent and target match expected CAS values.
fn eb5_3_cas_ok(exp_parent: int, got_parent: int, exp_target: int, got_target: int) -> int =
  exp_parent <= 0 ? 0 :
  exp_target <= 0 ? 0 :
  exp_parent == got_parent && exp_target == got_target ? 1 : 0;

/// Reject publication if the final tree receipt does not match the CAS target.
fn eb5_3_tree_ok(target_tree: int, receipt_tree: int, fresh: int) -> int =
  fresh != 0 && target_tree > 0 && target_tree == receipt_tree ? 1 : 0;

/// Enforce monotonic generation increment across CAS swaps.
fn eb5_3_gen_ok(prev_gen: int, next_gen: int) -> int =
  prev_gen >= 0 && next_gen == prev_gen + 1 ? 1 : 0;

/// Run all GS-SWARM-PUBLICATION-PARENT-CAS-CONTRACT contract checks.
effect(pure) fn main() -> int =
  eb5_3_cas_ok(10, 10, 20, 20) != 1 ? 1 :
  eb5_3_cas_ok(10, 11, 20, 20) != 0 ? 2 :
  eb5_3_cas_ok(10, 10, 20, 21) != 0 ? 3 :
  eb5_3_tree_ok(55, 55, 1) != 1 ? 4 :
  eb5_3_tree_ok(55, 55, 0) != 0 ? 5 :
  eb5_3_gen_ok(7, 8) != 1 ? 6 :
  eb5_3_gen_ok(7, 9) != 0 ? 7 :
  0;
