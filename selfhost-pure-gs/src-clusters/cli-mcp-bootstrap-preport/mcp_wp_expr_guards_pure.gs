// Pure-GS extraction: src/mcp-stdio.mjs:6386-6485 (diagnostic finalize & WP expr helper guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn diag_ok(diag_len: int) -> int =
  diag_len == 0 ? 1 : 0;

fn diag_stage_mode(verify_flag: int) -> int =
  verify_flag != 0 ? 2 : 1;

fn wp_repair_select(wp_repaired: int, has_repaired: int) -> int =
  wp_repaired != 0 ? 2 : (has_repaired != 0 ? 1 : 0);

fn is_int_literal(has_expr: int, is_lit: int, is_int: int) -> int =
  (has_expr != 0 && is_lit != 0 && is_int != 0) ? 1 : 0;

fn inline_eligible(depth: int, has_callee: int, has_body: int, arity_eq: int) -> int =
  (depth > 0 && has_callee != 0 && has_body != 0 && arity_eq != 0) ? 1 : 0;

fn uses_only_params_route(op_kind: int, in_param_set: int) -> int =
  op_kind == 1 ? (in_param_set != 0 ? 1 : 0) : (op_kind == 2 ? 0 : 1);

fn neg_simplify_route(is_int_lit: int, is_inner_neg: int) -> int =
  is_int_lit != 0 ? 1 : (is_inner_neg != 0 ? 2 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? diag_ok(a) :
  op == 1 ? diag_stage_mode(a) :
  op == 2 ? wp_repair_select(a, b) :
  op == 3 ? is_int_literal(a, b, c) :
  op == 4 ? inline_eligible(a, b, c, d) :
  op == 5 ? uses_only_params_route(a, b) :
  op == 6 ? neg_simplify_route(a, b) :
  99;
