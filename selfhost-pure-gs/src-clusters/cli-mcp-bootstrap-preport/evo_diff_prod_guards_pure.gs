// Pure-GS extraction: src/evolution.mjs:11446-11545 (nativeDifferenceProduct folding/component/edge guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn diff_add_fold_kind(both_int: int, a_zero: int, b_zero: int, a_int_b_not: int, b_int: int) -> int =
  both_int != 0 ? 1 :
  (a_zero != 0 ? 2 :
  (b_zero != 0 ? 3 :
  (a_int_b_not != 0 ? 4 :
  (b_int != 0 ? 5 : 6))));

fn diff_sub_fold_kind(both_int: int, b_zero: int, a_zero: int, a_eq_b: int, b_int: int, b_is_neg: int) -> int =
  both_int != 0 ? 1 :
  (b_zero != 0 ? 2 :
  (a_zero != 0 ? 3 :
  (a_eq_b != 0 ? 4 :
  (b_int != 0 ? 5 :
  (b_is_neg != 0 ? 6 : 7)))));

fn diff_min_fold_kind(a_eq_b: int, both_int: int, a_lte_b: int) -> int =
  a_eq_b != 0 ? 1 : (both_int != 0 ? (a_lte_b != 0 ? 2 : 3) : 4);

fn diff_boundary_fold_ok(is_arith_op: int, type_is_int: int, args_all_short_int: int) -> int =
  (is_arith_op != 0 && type_is_int != 0 && args_all_short_int != 0) ? 1 : 0;

fn diff_component_eligible(local_len: int, all_int: int, has_non_eq_multi: int, any_non_true_guard: int) -> int =
  (local_len >= 2 && all_int != 0 && has_non_eq_multi != 0 && any_non_true_guard == 0) ? 1 : 0;

fn diff_edge_reflexive_skip(is_rel_op: int, args_len: int, same_hash: int) -> int =
  (is_rel_op != 0 && args_len == 2 && same_hash != 0) ? 1 : 0;

fn diff_edge_dedup_insert(key_present: int) -> int =
  key_present == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? diff_add_fold_kind(a, b, c, d, e) :
  op == 1 ? diff_sub_fold_kind(a, b, c, d, e, f) :
  op == 2 ? diff_min_fold_kind(a, b, c) :
  op == 3 ? diff_boundary_fold_ok(a, b, c) :
  op == 4 ? diff_component_eligible(a, b, c, d) :
  op == 5 ? diff_edge_reflexive_skip(a, b, c) :
  op == 6 ? diff_edge_dedup_insert(a) : 0;
