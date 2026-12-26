// Pure-GS extraction: src/mcp-stdio.mjs:6586-6685 (linear shift, splitConditionalWP & renderPureExpr guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn linear_shift_route(lhs_op: int, lhs_len2: int, has_rv: int, has_c1: int, has_c0: int) -> int =
  (lhs_len2 == 0 || has_rv == 0) ? 0 :
  (lhs_op == 1 && has_c1 != 0) ? 1 :
  (lhs_op == 2 && has_c1 != 0) ? 2 :
  (lhs_op == 2 && has_c0 != 0) ? 3 : 0;

fn split_wp_route(is_obj: int, depth: int, op_code: int, args_len: int, lhs_is_if: int, rhs_is_if: int) -> int =
  (is_obj == 0 || depth == 0) ? 0 :
  (op_code == 1 && args_len == 2) ? 1 :
  (op_code == 2 && args_len == 3) ? 2 :
  (op_code == 3 && args_len == 2 && lhs_is_if != 0) ? 3 :
  (op_code == 3 && args_len == 2 && rhs_is_if != 0) ? 4 : 0;

fn flip_cmp_code(op_code: int) -> int =
  op_code == 1 ? 2 :
  op_code == 2 ? 1 :
  op_code == 3 ? 4 :
  op_code == 4 ? 3 :
  op_code == 5 ? 6 :
  op_code == 6 ? 5 : 0;

fn render_not_parens(can_flip: int, parent_prec: int) -> int =
  can_flip == 0 ? 0 : (parent_prec > 3 ? 2 : 1);

fn render_if_parens(parent_prec: int) -> int =
  parent_prec > 1 ? 2 : 1;

fn sub_zero_cmp_route(is_ge_or_gt: int, lhs_is_sub: int, rhs_is_zero_lit: int) -> int =
  (is_ge_or_gt != 0 && lhs_is_sub != 0 && rhs_is_zero_lit != 0) ? 1 : 0;

fn render_literal_kind(is_int_type: int, is_bool: int, is_str: int) -> int =
  is_int_type != 0 ? 1 : (is_bool != 0 ? 2 : (is_str != 0 ? 3 : 4));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? linear_shift_route(a, b, c, d, e) :
  op == 1 ? split_wp_route(a, b, c, d, e, f) :
  op == 2 ? flip_cmp_code(a) :
  op == 3 ? render_not_parens(a, b) :
  op == 4 ? render_if_parens(a) :
  op == 5 ? sub_zero_cmp_route(a, b, c) :
  op == 6 ? render_literal_kind(a, b, c) : 0;
