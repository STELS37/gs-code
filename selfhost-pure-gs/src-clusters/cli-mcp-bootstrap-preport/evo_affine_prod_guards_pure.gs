// Pure-GS extraction: src/evolution.mjs:11646-11745 (nativeAffineProduct scaling/min/max/dominance guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn affine_prod_eligible(fields_len: int) -> int =
  fields_len >= 2 ? 1 : 0;

fn affine_scale_kind(k_is_zero: int, k_is_one: int, k_is_neg_one: int, val_is_int: int) -> int =
  k_is_zero != 0 ? 0 :
  (k_is_one != 0 ? 1 :
  (k_is_neg_one != 0 ? 2 :
  (val_is_int != 0 ? 3 : 4)));

fn affine_min_max_fold(a_eq_b: int, both_int: int, is_max: int, a_val: int, b_val: int) -> int =
  a_eq_b != 0 ? 1 :
  (both_int != 0 ? ((is_max != 0 ? (a_val >= b_val) : (a_val <= b_val)) ? 2 : 3) : 4);

fn affine_is_min_if(op_is_if: int, cond_is_lte: int, arms_match: int) -> int =
  (op_is_if != 0 && cond_is_lte != 0 && arms_match != 0) ? 1 : 0;

fn affine_is_max_if(op_is_if: int, cond_is_gte: int, arms_match: int) -> int =
  (op_is_if != 0 && cond_is_gte != 0 && arms_match != 0) ? 1 : 0;

fn affine_lo_dominates(same_hash: int, both_int: int, expr_val: int, b_val: int, is_max_tree: int, is_neg: int) -> int =
  same_hash != 0 ? 1 :
  ((both_int != 0 && expr_val >= b_val) ? 1 :
  (is_max_tree != 0 ? 2 :
  (is_neg != 0 ? 3 : 0)));

fn affine_hi_dominates(same_hash: int, both_int: int, expr_val: int, b_val: int, is_min_tree: int, is_neg: int) -> int =
  same_hash != 0 ? 1 :
  ((both_int != 0 && expr_val <= b_val) ? 1 :
  (is_min_tree != 0 ? 2 :
  (is_neg != 0 ? 3 : 0)));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? affine_prod_eligible(a) :
  op == 1 ? affine_scale_kind(a, b, c, d) :
  op == 2 ? affine_min_max_fold(a, b, c, d, e) :
  op == 3 ? affine_is_min_if(a, b, c) :
  op == 4 ? affine_is_max_if(a, b, c) :
  op == 5 ? affine_lo_dominates(a, b, c, d, e, f) :
  op == 6 ? affine_hi_dominates(a, b, c, d, e, f) : 0;
