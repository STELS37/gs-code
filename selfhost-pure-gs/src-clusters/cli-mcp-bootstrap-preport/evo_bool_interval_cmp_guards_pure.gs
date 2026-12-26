// Pure-GS extraction: src/evolution.mjs:10246-10345 (booleanResult finalize, intCmpInterval & mutuallyExclusiveGuards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bool_result_eligible(mentions_res: int, task_complex: int, task_has_range: int) -> int =
  (mentions_res == 0 || (task_complex == 0 && task_has_range == 0)) ? 0 : 1;

fn bool_contract_complex_ok(task_complex: int, contract_complex: int) -> int =
  (task_complex == 0 && contract_complex == 0) ? 0 : 1;

fn bool_depth_mode(depth: int) -> int =
  depth <= 128 ? 1 : 2;

fn int_cmp_args_ok(has_pred: int, is_opp_op: int, args_len: int, a_is_int: int, b_is_int: int) -> int =
  (has_pred != 0 && is_opp_op != 0 && args_len == 2 && a_is_int != 0 && b_is_int != 0) ? 1 : 0;

fn int_cmp_orient(a_is_lit: int, b_is_lit: int, ha_le_hb: int) -> int =
  (b_is_lit != 0 && a_is_lit == 0) ? 1 :
  (a_is_lit != 0 && b_is_lit == 0) ? 2 :
  ha_le_hb != 0 ? 3 : 4;

fn int_cmp_flip_op(op_code: int) -> int =
  op_code == 1 ? 3 :
  op_code == 2 ? 4 :
  op_code == 3 ? 1 :
  op_code == 4 ? 2 :
  op_code == 5 ? 5 :
  op_code == 6 ? 6 : 0;

fn int_cmp_interval_kind(op_code: int) -> int =
  op_code == 5 ? 1 :
  op_code == 3 ? 2 :
  op_code == 4 ? 3 :
  op_code == 1 ? 4 :
  op_code == 2 ? 5 :
  op_code == 6 ? 6 : 0;

fn mutex_guard_precheck(depth: int, is_complementary: int) -> int =
  depth > 4 ? 0 : (is_complementary != 0 ? 1 : 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bool_result_eligible(a, b, c) :
  op == 1 ? bool_contract_complex_ok(a, b) :
  op == 2 ? bool_depth_mode(a) :
  op == 3 ? int_cmp_args_ok(a, b, c, d, e) :
  op == 4 ? int_cmp_orient(a, b, c) :
  op == 5 ? int_cmp_flip_op(a) :
  op == 6 ? int_cmp_interval_kind(a) :
  op == 7 ? mutex_guard_precheck(a, b) : 0;
