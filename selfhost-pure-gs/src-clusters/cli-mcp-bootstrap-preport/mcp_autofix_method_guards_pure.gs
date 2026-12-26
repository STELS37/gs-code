// Pure-GS extraction: src/mcp-stdio.mjs:5986-6085 (autofix method/length/math idiom guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn py_ternary_ok(has_then: int, has_cond: int, has_else: int, nested_if: int) -> int =
  (has_then != 0 && has_cond != 0 && has_else != 0 && nested_if == 0) ? 1 : 0;

fn method_prim_kind(method_code: int, recv_type: int) -> int =
  (method_code == 1 && recv_type == 1) ? 1 :
  ((method_code == 2 && recv_type == 1) ? 2 :
  ((method_code == 3 && recv_type == 1) ? 3 :
  ((method_code == 3 && recv_type == 2) ? 4 :
  ((method_code == 3 && recv_type == 3) ? 5 : 0))));

fn prop_len_kind(recv_type: int) -> int =
  (recv_type >= 1 && recv_type <= 3) ? recv_type : 0;

fn math_shadow_skip(is_math_prefix: int, is_defined_fn: int) -> int =
  (is_math_prefix == 0 && is_defined_fn != 0) ? 1 : 0;

fn math_arity_ok(op_code: int, argc: int) -> int =
  (op_code == 1 && argc == 1) ? 1 :
  (((op_code == 2 || op_code == 3) && argc == 2) ? 1 :
  ((op_code == 4 && argc == 3) ? 1 : 0));

fn math_eval_int(op_code: int, a: int, b: int, c: int) -> int =
  op_code == 1 ? a :
  (op_code == 2 ? (a < b ? a : b) :
  (op_code == 3 ? (a > b ? a : b) :
  (op_code == 4 ? (a < b ? b : (a > c ? c : a)) : 0)));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? py_ternary_ok(a, b, c, d) :
  op == 1 ? method_prim_kind(a, b) :
  op == 2 ? prop_len_kind(a) :
  op == 3 ? math_shadow_skip(a, b) :
  op == 4 ? math_arity_ok(a, b) :
  op == 5 ? math_eval_int(a, b, c, d) :
  99;
