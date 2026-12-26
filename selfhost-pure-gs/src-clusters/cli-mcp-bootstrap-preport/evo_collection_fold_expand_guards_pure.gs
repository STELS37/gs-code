// Pure-GS extraction: src/evolution.mjs:15546-15645 (collectionFoldCapacity, dependent expr lowering, expand totality & concat/append/filter fold guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn min2(x: int, y: int) -> int = x <= y ? x : y;

fn collection_fold_probe_mode(dependent_res: int, seed_has_coords: int, inv_same_hash: int) -> int =
  dependent_res == 0 ? 1 :
  (seed_has_coords == 0 && inv_same_hash == 1) ? 2 :
  seed_has_coords == 0 ? 9 : 3;

fn expr_dep_action(has_expr: int, is_fixed_coord: int, is_dependent: int, is_kind_fixed: int, kernel_nested: int) -> int =
  has_expr == 1 ? 1 :
  is_fixed_coord == 0 ? 9 :
  is_dependent == 0 ? 2 :
  (is_kind_fixed == 1 && kernel_nested == 0) ? 3 : 8;

fn seq_fold_expand_mode(is_fold: int, is_seq_res: int, is_append_indep: int, has_concat_builder: int, is_filter_fastpath: int) -> int =
  (is_fold == 1 && is_seq_res == 1 && is_append_indep == 0 && has_concat_builder == 0) ? 9 :
  (is_fold == 1 && is_seq_res == 1 && is_append_indep == 0) ? 1 :
  (is_fold == 1 && is_seq_res == 1 && is_filter_fastpath == 1) ? 2 :
  (is_fold == 1 && is_seq_res == 1) ? 3 :
  is_fold == 1 ? 4 : 0;

fn concat_fold_bound(has_agg: int, non_inc: int, src_agg: int, src_max: int, k_max: int) -> int =
  (has_agg == 1 && non_inc == 1) ? min2(src_agg, src_max * k_max) : (src_max * k_max);

fn expand_totality_guard(fn_total: int, step_total: int) -> int =
  fn_total == 0 ? 1 :
  step_total == 0 ? 2 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? collection_fold_probe_mode(a, b, c) :
  op == 1 ? expr_dep_action(a, b, c, d, e) :
  op == 2 ? seq_fold_expand_mode(a, b, c, d, e) :
  op == 3 ? concat_fold_bound(a, b, c, d, e) :
  op == 4 ? expand_totality_guard(a, b) : 9;
