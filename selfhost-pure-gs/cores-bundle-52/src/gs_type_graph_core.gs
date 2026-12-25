fn tg_opcode_lo(expr_id: int) -> int =
  (expr_id <= 2) ? 3 :
  (expr_id <= 6) ? 4 :
  (expr_id <= 8) ? 5 :
  (expr_id <= 10) ? 6 :
  (expr_id == 11) ? 7 : 8;

fn tg_opcode_hi(expr_id: int) -> int =
  (expr_id == 13) ? 9 :
  (expr_id == 14) ? 10 :
  (expr_id == 15) ? 11 :
  (expr_id == 16) ? 12 :
  (expr_id == 17) ? 13 :
  (expr_id == 18) ? 14 :
  (expr_id == 19) ? 15 :
  (expr_id == 20) ? 16 :
  (expr_id == 21) ? 17 : 0;

fn tg_opcode_for_expr(expr_id: int) -> int =
  (expr_id <= 12) ? tg_opcode_lo(expr_id) : tg_opcode_hi(expr_id);

fn tg_symbols_len_ok(is_arr: int, sym_len: int, tok_buf_1: int) -> int =
  (is_arr == 1) ? ((sym_len == (tok_buf_1 + 1)) ? 1 : 0) : 0;

fn tg_symbol_identity_ok(has_name: int, name_eq_id: int, has_rev: int, rev_eq_name: int) -> int =
  ((has_name == 1) ? ((name_eq_id == 1) ? 1 : 0) : 1) == 1 ?
    ((has_rev == 1) ? ((rev_eq_name == 1) ? 1 : 0) : 1)
  : 0;

fn tg_add_args_ok(args_len: int) -> int =
  (args_len <= 3) ? 1 : 0;

fn tg_literal_code_ok(code: int) -> int =
  (code >= 1) ? ((code <= 4) ? 1 : 0) : 0;

fn tg_type_span_ok(has_span: int, span_start: int, span_end: int, type_code: int) -> int =
  (has_span == 1) ?
    ((span_end == (span_start + 1)) ?
      tg_literal_code_ok(type_code)
    : 0)
  : 0;

fn tg_decl_fn_ok(symbol_nonzero: int, already_has_fn: int) -> int =
  (symbol_nonzero == 1) ? ((already_has_fn == 0) ? 1 : 0) : 0;

fn tg_decl_param_ok(id_nonzero: int, already_has_param: int) -> int =
  (id_nonzero == 1) ? ((already_has_param == 0) ? 1 : 0) : 0;

fn tg_expr_literal_code(is_text: int, is_bool: int) -> int =
  (is_text == 1) ? 3 : ((is_bool == 1) ? 2 : 1);

fn tg_callable_ok(has_callee: int, shadowed: int) -> int =
  (has_callee == 1) ? ((shadowed == 0) ? 1 : 0) : 0;

fn tg_iter_args_ok(has_rule: int, args_len: int, min_args: int) -> int =
  (has_rule == 1) ? ((args_len >= min_args) ? 1 : 0) : 0;

fn tg_call_arity_ok(params_len: int, expected_len: int) -> int =
  (params_len == expected_len) ? 1 : 0;

fn tg_op_arity_ok(has_code: int, args_len: int, expected_arity: int) -> int =
  (has_code == 1) ? ((args_len == expected_arity) ? 1 : 0) : 0;

fn tg_body_count_ok(body_count: int) -> int =
  (body_count <= 1) ? 1 : 0;

fn tg_decode_header_ok(state_len: int, workspace: int, status: int, solved_count: int, node_count: int) -> int =
  (state_len != workspace) ? 0 :
  (status == 2) ? 2 :
  (status == 3) ? 3 :
  (status != 1) ? 4 :
  (solved_count == node_count) ? 1 : 4;

fn tg_decode_slot_ok(slot_tag: int, type_code: int) -> int =
  (slot_tag == 2) ? tg_literal_code_ok(type_code) : 0;

fn tg_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tg_opcode_for_expr(a) :
  (op == 1) ? tg_symbols_len_ok(a, b, c) :
  (op == 2) ? tg_symbol_identity_ok(a, b, c, d) :
  (op == 3) ? tg_add_args_ok(a) :
  (op == 4) ? tg_literal_code_ok(a) :
  (op == 5) ? tg_type_span_ok(a, b, c, d) :
  (op == 6) ? tg_decl_fn_ok(a, b) :
  (op == 7) ? tg_decl_param_ok(a, b) :
  (0 - 1);

fn tg_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? tg_expr_literal_code(a, b) :
  (op == 9) ? tg_callable_ok(a, b) :
  (op == 10) ? tg_iter_args_ok(a, b, c) :
  (op == 11) ? tg_call_arity_ok(a, b) :
  (op == 12) ? tg_op_arity_ok(a, b, c) :
  (op == 13) ? tg_body_count_ok(a) :
  (op == 14) ? tg_decode_header_ok(a, b, c, d, e) :
  (op == 15) ? tg_decode_slot_ok(a, b) :
  (0 - 1);

fn tg_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? tg_dispatch_lo(op, a, b, c, d, e, f, g) :
    tg_dispatch_hi(op, a, b, c, d, e, f, g);
