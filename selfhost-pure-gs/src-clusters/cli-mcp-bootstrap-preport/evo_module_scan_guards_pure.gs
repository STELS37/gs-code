// Pure-GS zero-libc port of src/evolution.mjs scanModuleSource guards (W95).
// Mirrors lines 3899-3999. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn record_specifier_guard(is_str:int, starts_dot:int, is_builtin:int, is_opaque_prefix:int) -> int =
  is_str == 0 ? 1 :
  (starts_dot != 0 ? 2 :
  (is_builtin != 0 ? 0 :
  (is_opaque_prefix != 0 ? 1 : 3)));

fn paren_depth_step(tok_kind:int, depth:int) -> int =
  tok_kind == 1 ? depth + 1 :
  ((tok_kind == 2 && depth > 0) ? depth - 1 : depth);

fn brace_stack_step(tok_kind:int, paren_depth:int, stack_len:int, has_pending:int) -> int =
  tok_kind == 1 ? (paren_depth == 0 ? (has_pending != 0 ? 2 : 1) : 1) :
  (tok_kind == 2 ? (stack_len > 0 ? 3 : 301) : 0);

fn method_shorthand_guard(paren_depth:int, is_ident:int, is_ctrl:int, prev_dot:int, next_lparen:int, prev_ok:int, close_lbrace:int) -> int =
  (paren_depth == 0 && is_ident != 0 && is_ctrl == 0 && prev_dot == 0 && next_lparen != 0 && prev_ok != 0 && close_lbrace != 0) ? 1 : 0;

fn function_decl_guard(prev_dot:int, has_star:int, next_ident:int, next_lparen:int, next_lparam:int, prev_assign:int, name_ok:int) -> int =
  prev_dot != 0 ? 0 :
  ((next_ident != 0 && next_lparen != 0) ? (has_star != 0 ? 2 : 1) :
  ((next_lparam != 0 && prev_assign != 0 && name_ok != 0) ? 3 : 0));

fn import_stmt_guard(prev_dot:int, next_kind:int, arg_is_str:int, after_ok:int) -> int =
  prev_dot != 0 ? 0 :
  (next_kind == 1 ? ((arg_is_str != 0 && after_ok != 0) ? 1 : 601) :
  (next_kind == 2 ? 0 :
  (next_kind == 3 ? 2 : 3)));

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? record_specifier_guard(a0, a1, a2, a3) :
  (op == 2 ? paren_depth_step(a0, a1) :
  (op == 3 ? brace_stack_step(a0, a1, a2, a3) :
  (op == 4 ? method_shorthand_guard(a0, a1, a2, a3, a4, a5, a6) :
  (op == 5 ? function_decl_guard(a0, a1, a2, a3, a4, a5, a6) :
  (op == 6 ? import_stmt_guard(a0, a1, a2, a3) : 999)))));
