// Pure-GS extraction: src/mcp-stdio.mjs:5586-5685 (guard block tail + tryRewriteBraceIfChain guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn tail_stmt_ok(is_stmt: int, has_ret: int, is_decl: int, is_assign: int, stmts_len: int) -> int =
  (is_stmt == 1 && (has_ret == 1 || (is_decl == 0 && is_assign == 0 && stmts_len > 1))) ? 1 : 0;

fn bind_prefix_ok(is_if_ret: int, is_valid_bind: int, already_seen: int) -> int =
  (is_if_ret == 1 || (is_valid_bind == 1 && already_seen == 0)) ? 1 : 0;

fn if_cond_ok(has_open_p: int, has_close_p: int, has_brace: int, has_semi_before: int, has_cond: int) -> int =
  (has_cond == 1 && (has_open_p == 1 ? has_close_p == 1 : (has_brace == 1 && has_semi_before == 0))) ? 1 : 0;

fn then_body_ok(has_close_b: int, has_forbidden: int, has_clean_then: int, has_nested_brace: int) -> int =
  (has_close_b == 1 && has_forbidden == 0 && has_clean_then == 1 && has_nested_brace == 0) ? 1 : 0;

fn else_step_mode(starts_else: int, next_is_ident: int, next_is_if: int, next_is_brace: int) -> int =
  (starts_else == 0 || next_is_ident == 1) ? 0 :
  (next_is_if == 1 ? 1 : (next_is_brace == 1 ? 2 : 0));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? tail_stmt_ok(a, b, c, d, e) :
  op == 1 ? bind_prefix_ok(a, b, c) :
  op == 2 ? if_cond_ok(a, b, c, d, e) :
  op == 3 ? then_body_ok(a, b, c, d) :
  op == 4 ? else_step_mode(a, b, c, d) :
  99;
