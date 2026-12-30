// tests/std/gs_swarm_publication_exact_final_tree_receipt_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PUBLICATION-EXACT-FINAL-TREE-RECEIPT.

/// Validate exact tree hash equality between publication candidate and final receipt.
fn eb5_2_tree_bind_ok(tree_id: int, receipt_tree_id: int, verified: int) -> int =
  verified == 0 ? 0 :
  tree_id <= 0 ? 0 :
  tree_id == receipt_tree_id ? 1 : 0;

/// Enforce Atlas and passport projection regeneration matching the exact final tree.
fn eb5_2_proj_parity_ok(atlas_tree: int, pp_tree: int, final_tree: int) -> int =
  final_tree <= 0 ? 0 :
  atlas_tree == final_tree && pp_tree == final_tree ? 1 : 0;

/// Reject stale or zero-epoch publication receipts.
fn eb5_2_epoch_ok(cur_epoch: int, receipt_epoch: int) -> int =
  cur_epoch > 0 && receipt_epoch == cur_epoch ? 1 : 0;

/// Run all GS-SWARM-PUBLICATION-EXACT-FINAL-TREE-RECEIPT contract checks.
effect(pure) fn main() -> int =
  eb5_2_tree_bind_ok(101, 101, 1) != 1 ? 1 :
  eb5_2_tree_bind_ok(101, 102, 1) != 0 ? 2 :
  eb5_2_tree_bind_ok(101, 101, 0) != 0 ? 3 :
  eb5_2_proj_parity_ok(99, 99, 99) != 1 ? 4 :
  eb5_2_proj_parity_ok(99, 98, 99) != 0 ? 5 :
  eb5_2_epoch_ok(5, 5) != 1 ? 6 :
  eb5_2_epoch_ok(5, 4) != 0 ? 7 :
  0;
