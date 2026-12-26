// Pure-GS extraction: src/evolution.mjs:10946-11045 (nativeDefaultExpression, fixedRecordResult, observedSequenceResult guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn default_expr_kind(type_code: int) -> int =
  type_code == 1 ? 1 :
  type_code == 2 ? 2 :
  type_code == 3 ? 3 :
  type_code == 4 ? 4 : 0;

fn fixed_record_enter(has_fields: int) -> int =
  has_fields != 0 ? 1 : 0;

fn record_eq_expand(op_is_eq: int, has_members: int) -> int =
  (op_is_eq != 0 && has_members != 0) ? 1 : 0;

fn seq_result_enter(has_elem_type: int) -> int =
  has_elem_type != 0 ? 1 : 0;

fn seq_clause_skip(is_contract: int, op_is_eq: int) -> int =
  (is_contract != 0 || op_is_eq == 0) ? 1 : 0;

fn seq_obs_if_ok(has_obs: int, desired_is_if: int, dep_desired: int, dep_obs_args: int) -> int =
  (has_obs != 0 && desired_is_if != 0 && dep_desired == 0 && dep_obs_args == 0) ? 1 : 0;

fn seq_concat_match(same_read_yes: int, read_no: int, same_fb_no: int) -> int =
  (same_read_yes != 0 && read_no != 0 && same_fb_no != 0) ? 1 : 0;

fn seq_update_match(has_cand: int, same_read_no: int, at_is_int: int) -> int =
  (has_cand == 0 && same_read_no != 0 && at_is_int != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? default_expr_kind(a) :
  op == 1 ? fixed_record_enter(a) :
  op == 2 ? record_eq_expand(a, b) :
  op == 3 ? seq_result_enter(a) :
  op == 4 ? seq_clause_skip(a, b) :
  op == 5 ? seq_obs_if_ok(a, b, c, d) :
  op == 6 ? seq_concat_match(a, b, c) :
  op == 7 ? seq_update_match(a, b, c) : 0;
