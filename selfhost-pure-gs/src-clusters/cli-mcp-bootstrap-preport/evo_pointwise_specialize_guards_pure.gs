// Pure-GS extraction: src/evolution.mjs:11046-11145 (nativePointwiseEquation, specializeResult, nativeMatchArms guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn pointwise_fold_ok(is_fold_op: int, type_is_bool: int, init_is_true: int) -> int =
  (is_fold_op != 0 && type_is_bool != 0 && init_is_true != 0) ? 1 : 0;

fn pointwise_step_ok(has_step: int, req_len: int, body_is_and: int, param_len: int, expected_param_len: int) -> int =
  (has_step != 0 && req_len == 0 && body_is_and != 0 && param_len == expected_param_len) ? 1 : 0;

fn spec_if_fold(b_eq_c: int, b_true: int, c_false: int, b_false: int, c_true: int) -> int =
  b_eq_c != 0 ? 1 :
  (b_true != 0 && c_false != 0) ? 2 :
  (b_false != 0 && c_true != 0) ? 3 : 0;

fn spec_eq_ne_bool(is_eq: int, bit_val: int) -> int =
  bit_val == is_eq ? 1 : 2;

fn spec_variant_cmp(tag_eq: int, is_eq: int) -> int =
  tag_eq == 0 ? (is_eq != 0 ? 0 : 1) : 2;

fn match_arms_root_ok(op_is_if: int, cond_is_case: int, has_cases: int, tag_eq_first: int) -> int =
  (op_is_if != 0 && cond_is_case != 0 && has_cases != 0 && tag_eq_first != 0) ? 1 : 0;

fn match_singleton_ok(cases_len: int, arms_same: int) -> int =
  (cases_len == 1 && arms_same != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? pointwise_fold_ok(a, b, c) :
  op == 1 ? pointwise_step_ok(a, b, c, d, e) :
  op == 2 ? spec_if_fold(a, b, c, d, e) :
  op == 3 ? spec_eq_ne_bool(a, b) :
  op == 4 ? spec_variant_cmp(a, b) :
  op == 5 ? match_arms_root_ok(a, b, c, d) :
  op == 6 ? match_singleton_ok(a, b) : 0;
