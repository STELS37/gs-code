// Pure-GS extraction: src/evolution.mjs:13046-13145 (constructive extremum & baseOk checks)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn eval_int_cmp(cmp_op: int, cmp_sign: int) -> int =
  cmp_op == 0 ? (cmp_sign == 0 ? 1 : 0) :
  cmp_op == 1 ? (cmp_sign != 0 ? 1 : 0) :
  cmp_op == 2 ? (cmp_sign == 1 ? 1 : 0) :
  cmp_op == 3 ? (cmp_sign != 2 ? 1 : 0) :
  cmp_op == 4 ? (cmp_sign == 2 ? 1 : 0) :
  cmp_op == 5 ? (cmp_sign != 1 ? 1 : 0) : 0;

fn match_extremum_kind(op_kind: int, same_tf: int, swap_tf: int) -> int =
  (same_tf == 0 && swap_tf == 0) ? 0 :
  op_kind == 0 ? (same_tf != 0 ? 1 : 2) :
  op_kind == 1 ? (same_tf != 0 ? 2 : 1) : 0;

fn make_extremum_lit(kind: int, va: int, vb: int) -> int =
  kind == 1 ? (va >= vb ? va : vb) :
  kind == 2 ? (va <= vb ? va : vb) : 0;

fn simplify_ext_stack_ok(count: int) -> int =
  count <= 32 ? 1 : 0;

fn base_ok_has_checks(eq_len: int, ineq_len: int, ne_len: int) -> int =
  (eq_len + ineq_len + ne_len) > 0 ? 1 : 0;

fn base_ok_select_ok(has_local_val: int, has_base_ok: int) -> int =
  has_local_val == 0 ? 0 : (has_base_ok != 0 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? eval_int_cmp(a, b) :
  op == 1 ? match_extremum_kind(a, b, c) :
  op == 2 ? make_extremum_lit(a, b, c) :
  op == 3 ? simplify_ext_stack_ok(a) :
  op == 4 ? base_ok_has_checks(a, b, c) :
  op == 5 ? base_ok_select_ok(a, b) : 0;
