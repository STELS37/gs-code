// tests/std/gs_swarm_publication_exact_final_tree_receipt_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PUBLICATION-EXACT-FINAL-TREE-RECEIPT.

/// Validate exact final staged-tree, parent digest, and receipt freshness binding.
fn swft_receipt_ok(tree_cur: int, tree_rec: int, par_cur: int, par_rec: int, gen_cur: int, gen_rec: int) -> int =
  tree_cur != tree_rec ? 0 :
  par_cur != par_rec ? 0 :
  gen_cur != gen_rec ? 0 :
  1;

/// Verify exact match succeeds and stale artifact/parent/gen receipts fail closed.
fn main() -> int =
  swft_receipt_ok(101, 101, 202, 202, 7, 7) != 1 ? 1 :
  swft_receipt_ok(101, 101, 202, 202, 8, 7) != 0 ? 2 :
  swft_receipt_ok(101, 109, 202, 202, 7, 7) != 0 ? 3 :
  swft_receipt_ok(101, 101, 202, 209, 7, 7) != 0 ? 4 :
  0;
