// Pure-GS extraction: src/evolution.mjs:10446-10545 (N-way disjunction flattening & fixedVectorResult shape guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn or_dep_right_lift(dep_b: int, dep_a: int) -> int =
  (dep_b == 0 && dep_a != 0) ? 1 : 0;

fn disjunct_flatten_ok(disjunct_len: int, all_and: int) -> int =
  (disjunct_len >= 2 && disjunct_len <= 12 && all_and != 0) ? 1 : 0;

fn disjunct_split_ok(conds_len: int, terms_len: int) -> int =
  (conds_len != 0 && terms_len != 0) ? 1 : 0;

fn disjunct_strategy(pairwise_excl: int, eff_guard_false: int) -> int =
  pairwise_excl != 0 ? 1 : (eff_guard_false != 0 ? 0 : 2);

fn fixed_vec_type_ok(is_ints: int) -> int =
  is_ints != 0 ? 1 : 0;

fn vec_shape_update(has_n: int, n_neg: int, has_shape: int, shape_eq_n: int) -> int =
  has_n == 0 ? 0 :
  (n_neg != 0 || (has_shape != 0 && shape_eq_n == 0)) ? 9 : 1;

fn guarded_len_skip(guard_is_true: int, guard_is_false: int, op_is_eq: int) -> int =
  (guard_is_true != 0 || guard_is_false != 0 || op_is_eq == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? or_dep_right_lift(a, b) :
  op == 1 ? disjunct_flatten_ok(a, b) :
  op == 2 ? disjunct_split_ok(a, b) :
  op == 3 ? disjunct_strategy(a, b) :
  op == 4 ? fixed_vec_type_ok(a) :
  op == 5 ? vec_shape_update(a, b, c, d) :
  op == 6 ? guarded_len_skip(a, b, c) : 0;
