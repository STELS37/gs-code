fn pc_scalar_type(type_code: int) -> int =
  (type_code == 1) ? 1 :
  (type_code == 2) ? 1 :
  (type_code == 3) ? 1 : 0;

fn pc_python_type_code(type_code: int) -> int =
  (type_code == 3) ? 3 : type_code;

fn pc_is_text_primitive(op_code: int) -> int =
  (op_code >= 10) ? ((op_code <= 13) ? 1 : 0) : 0;

fn pc_uses_text_sig(res_type: int, param_has_text: int) -> int =
  (res_type == 3) ? 1 : ((param_has_text == 1) ? 1 : 0);

fn pc_uses_text_node(seen: int, expr_type: int) -> int =
  (seen == 1) ? 0 :
  (expr_type == 3) ? 2 : 1;

fn pc_fn_sig_ok(res_type: int, param_has_non_scalar: int) -> int =
  (pc_scalar_type(res_type) == 1) ?
    ((param_has_non_scalar == 0) ? 1 : 0)
  : 0;

fn pc_expr_type_ok(expr_type: int) -> int =
  pc_scalar_type(expr_type);

fn pc_is_u32_binop(op_code: int) -> int =
  (op_code >= 21) ? ((op_code <= 30) ? 1 : 0) : 0;

fn pc_is_u32_shift(op_code: int) -> int =
  (op_code == 27) ? 1 : ((op_code == 28) ? 1 : 0);

fn pc_is_u32_rotate(op_code: int) -> int =
  (op_code == 29) ? 1 : ((op_code == 30) ? 1 : 0);

fn pc_emit_branch(op_code: int, expr_type: int, has_var: int, has_callee: int, has_operator: int) -> int =
  (pc_scalar_type(expr_type) == 0) ? 0 :
  (op_code == 1) ? 1 :
  (op_code == 2) ? ((has_var == 1) ? 2 : ((has_operator == 1) ? 10 : 0)) :
  (op_code == 3) ? ((has_callee == 1) ? 3 : ((has_operator == 1) ? 10 : 0)) :
  (pc_is_text_primitive(op_code) == 1) ? 4 :
  (op_code == 18) ? 5 :
  (op_code == 19) ? 6 :
  (op_code == 20) ? 7 :
  (pc_is_u32_rotate(op_code) == 1) ? 9 :
  (pc_is_u32_binop(op_code) == 1) ? 8 :
  (has_operator == 1) ? 10 : 0;

fn pc_literal_kind(expr_type: int) -> int =
  (expr_type == 2) ? 1 :
  (expr_type == 3) ? 2 :
  (expr_type == 1) ? 3 : 0;

fn pc_u32_mask_kind(op_code: int) -> int =
  (op_code >= 21) ?
    ((op_code <= 26) ? 1 :
     (op_code <= 28) ? 2 :
     (op_code <= 30) ? 3 : 0)
  : 0;

fn pc_param_emit_wrap(type_code: int) -> int =
  (type_code == 3) ? 1 : 0;

fn pc_text_at_in_bounds(idx: int, length: int) -> int =
  (idx < length) ? 1 : 0;

fn pc_clamp_n(n: int, v: int) -> int =
  (v < n) ? v : n;

fn pc_text_slice_len(n: int, a: int, b: int) -> int =
  (pc_clamp_n(n, b) > pc_clamp_n(n, a)) ?
    (pc_clamp_n(n, b) - pc_clamp_n(n, a))
  : 0;

fn pc_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? pc_scalar_type(a) :
  (op == 1) ? pc_python_type_code(a) :
  (op == 2) ? pc_is_text_primitive(a) :
  (op == 3) ? pc_uses_text_sig(a, b) :
  (op == 4) ? pc_uses_text_node(a, b) :
  (op == 5) ? pc_fn_sig_ok(a, b) :
  (op == 6) ? pc_expr_type_ok(a) :
  (op == 7) ? pc_is_u32_binop(a) :
  (0 - 1);

fn pc_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? pc_is_u32_shift(a) :
  (op == 9) ? pc_is_u32_rotate(a) :
  (op == 10) ? pc_emit_branch(a, b, c, d, e) :
  (op == 11) ? pc_literal_kind(a) :
  (op == 12) ? pc_u32_mask_kind(a) :
  (op == 13) ? pc_param_emit_wrap(a) :
  (op == 14) ? pc_text_at_in_bounds(a, b) :
  (op == 15) ? pc_text_slice_len(a, b, c) :
  (0 - 1);

fn pc_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? pc_dispatch_lo(op, a, b, c, d, e, f, g) :
    pc_dispatch_hi(op, a, b, c, d, e, f, g);
