// Pure-GS extraction: src/evolution.mjs:7446-7545 (keyedFoldPlan + affineRecurrence + usedFolds guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn is_collection_op(op_id: int) -> int =
  (op_id >= 1 && op_id <= 12) ? 1 : 0;

fn is_comp_root(op_id: int) -> int =
  (op_id >= 1 && op_id <= 15) ? 1 : 0;

fn affine_accept(has_rec: int, degree: int) -> int =
  (has_rec == 1 && degree <= 1) ? 1 : 0;

fn pred_complement(is_ne: int) -> int =
  is_ne == 1 ? 1 : 0;

fn keyed_fold_accept(has_proj: int, is_indep: int) -> int =
  (has_proj == 1 && is_indep == 1) ? 1 : 0;

fn fold_dep_kind(op_id: int) -> int =
  (op_id == 4 || op_id == 5 || op_id == 6) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? is_collection_op(a) :
  op == 1 ? is_comp_root(a) :
  op == 2 ? affine_accept(a, b) :
  op == 3 ? pred_complement(a) :
  op == 4 ? keyed_fold_accept(a, b) :
  op == 5 ? fold_dep_kind(a) :
  99;
