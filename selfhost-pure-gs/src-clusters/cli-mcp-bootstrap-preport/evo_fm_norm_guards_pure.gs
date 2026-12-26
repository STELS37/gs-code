// Pure-GS extraction: src/evolution.mjs:11746-11845 (nativeAffineProduct boundary/normalize/component/flatten/predicate guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn fm_boundary_fold(op_is_arith: int, type_is_int: int, has_args: int, all_short_int: int) -> int =
  (op_is_arith != 0 && type_is_int != 0 && has_args != 0 && all_short_int != 0) ? 1 : 0;

fn fm_norm_constraint_kind(g_is_zero: int, g_gt_one: int, rhs_is_int: int) -> int =
  g_is_zero != 0 ? 0 :
  ((g_gt_one != 0 && rhs_is_int != 0) ? 2 : 1);

fn fm_dedup_action(has_norm: int, has_prior: int) -> int =
  has_norm == 0 ? 0 :
  (has_prior == 0 ? 1 : 2);

fn fm_component_eligible(local_len: int, max_vars: int, all_int: int, has_non_contract: int, has_multi_non_eq: int, all_guard_true: int) -> int =
  (local_len >= 2 && local_len <= max_vars && all_int != 0 && has_non_contract != 0 && has_multi_non_eq != 0 && all_guard_true != 0) ? 1 : 0;

fn fm_flat_row_action(op_is_lit_true: int, op_is_and: int) -> int =
  op_is_lit_true != 0 ? 0 :
  (op_is_and != 0 ? 1 : 2);

fn fm_pred_filter(op_is_refl: int, args_len: int, same_hash: int, op_supported: int, all_int: int) -> int =
  (op_is_refl != 0 && args_len == 2 && same_hash != 0) ? 0 :
  ((op_supported != 0 && args_len == 2 && all_int != 0) ? 1 : 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? fm_boundary_fold(a, b, c, d) :
  op == 1 ? fm_norm_constraint_kind(a, b, c) :
  op == 2 ? fm_dedup_action(a, b) :
  op == 3 ? fm_component_eligible(a, b, c, d, e, f) :
  op == 4 ? fm_flat_row_action(a, b) :
  op == 5 ? fm_pred_filter(a, b, c, d, e) : 0;
