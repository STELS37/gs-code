// Pure-GS extraction: src/evolution.mjs:9946-10045 (splitResultComparison, complementary, functionalResult & finiteResult guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn split_cmp_eligible(is_int_cmp: int, dep_pred: int) -> int =
  (is_int_cmp != 0 && dep_pred != 0) ? 1 : 0;

fn split_decision_match(op_is_if: int, type_is_int: int, same_hash: int) -> int =
  (op_is_if != 0 && type_is_int != 0 && same_hash != 0) ? 1 : 0;

fn opposite_cmp_code(op_code: int) -> int =
  op_code == 1 ? 2 :
  op_code == 2 ? 1 :
  op_code == 3 ? 4 :
  op_code == 4 ? 3 :
  op_code == 5 ? 6 :
  op_code == 6 ? 5 : 0;

fn complementary_pair(a_not_b: int, b_not_a: int, a_op: int, b_op: int, same_args: int) -> int =
  (a_not_b != 0 || b_not_a != 0 || (opposite_cmp_code(a_op) != 0 && opposite_cmp_code(a_op) == b_op && same_args != 0)) ? 1 : 0;

fn functional_task_eligible(tasks_len: int, has_dep_or_if: int) -> int =
  (tasks_len == 1 && has_dep_or_if != 0) ? 1 : 0;

fn functional_node_route(dep: int, is_bool: int, is_res_var: int, is_not_res: int, is_eq: int, is_and: int, is_if_indep: int) -> int =
  (dep == 0 || is_bool == 0) ? 0 :
  is_res_var != 0 ? 1 :
  is_not_res != 0 ? 2 :
  is_eq != 0 ? 3 :
  is_and != 0 ? 4 :
  is_if_indep != 0 ? 5 : 6;

fn finite_result_eligible(is_bool_baseline: int, tasks_len: int, has_or_pred: int) -> int =
  (is_bool_baseline == 0 && tasks_len == 1 && has_or_pred != 0) ? 1 : 0;

fn ordered_choices_mode(choices_len: int) -> int =
  choices_len == 0 ? 0 : (choices_len == 1 ? 1 : 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? split_cmp_eligible(a, b) :
  op == 1 ? split_decision_match(a, b, c) :
  op == 2 ? opposite_cmp_code(a) :
  op == 3 ? complementary_pair(a, b, c, d, e) :
  op == 4 ? functional_task_eligible(a, b) :
  op == 5 ? functional_node_route(a, b, c, d, e, f, g) :
  op == 6 ? finite_result_eligible(a, b, c) :
  op == 7 ? ordered_choices_mode(a) : 0;
