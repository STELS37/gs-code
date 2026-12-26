// Pure-GS port of src/mcp-stdio.mjs:11286-11385 (W250)
// Straight-line control predicate/flag decoders & guarded control equivalence guards

fn predicate_kind(is_lit: int, lit_val: int, is_if: int, a_is_1: int, b_is_0: int) -> int =
  (is_lit != 0 && (lit_val == 0 || lit_val == 1)) ? 1 :
  (is_if != 0 && a_is_1 != 0 && b_is_0 != 0) ? 2 :
  is_if != 0 ? 3 :
  9101;

fn exact_range_gate(fits_s64: int) -> int =
  fits_s64 != 0 ? 1 : 9201;

fn flag_predicate_cc(has_flags_pred: int, cc: int) -> int =
  has_flags_pred != 0 ? (
    cc == 148 ? 10 :
    cc == 149 ? 11 :
    9301
  ) : (
    cc == 148 ? 1 :
    cc == 149 ? 2 :
    cc == 156 ? 3 :
    cc == 157 ? 4 :
    cc == 158 ? 5 :
    cc == 159 ? 6 :
    9302
  );

fn control_kernel_gate(ctrl_insns: int) -> int =
  ctrl_insns != 0 ? 1 : 9401;

fn cmp_eval(op_id: int, a: int, b: int) -> int =
  op_id == 1 ? (a == b ? 1 : 0) :
  op_id == 2 ? (a != b ? 1 : 0) :
  op_id == 3 ? (a < b ? 1 : 0) :
  op_id == 4 ? (a <= b ? 1 : 0) :
  op_id == 5 ? (a > b ? 1 : 0) :
  op_id == 6 ? (a >= b ? 1 : 0) :
  9501;

fn cmp_flip(op_id: int) -> int =
  op_id == 1 ? 1 :
  op_id == 2 ? 2 :
  op_id == 3 ? 6 :
  op_id == 4 ? 5 :
  op_id == 5 ? 4 :
  op_id == 6 ? 3 :
  9601;

fn eq_env_conflict(has_existing: int, existing_val: int, new_val: int) -> int =
  (has_existing != 0 && existing_val != new_val) ? 9701 : 1;

fn and_fold_len(has_false: int, rem_args: int) -> int =
  has_false != 0 ? 0 :
  rem_args == 0 ? 1 :
  rem_args == 1 ? 2 :
  3;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? predicate_kind(a1, a2, a3, a4, a5) :
  op == 2 ? exact_range_gate(a1) :
  op == 3 ? flag_predicate_cc(a1, a2) :
  op == 4 ? control_kernel_gate(a1) :
  op == 5 ? cmp_eval(a1, a2, a3) :
  op == 6 ? cmp_flip(a1) :
  op == 7 ? eq_env_conflict(a1, a2, a3) :
  op == 8 ? and_fold_len(a1, a2) :
  9999;
