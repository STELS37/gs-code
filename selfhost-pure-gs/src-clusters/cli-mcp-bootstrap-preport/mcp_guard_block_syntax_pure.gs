// Pure-GS extraction: src/mcp-stdio.mjs:5486-5585 (splitArgs + parsePureGuardBlock syntax guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn depth_step(depth: int, is_open: int, is_close: int) -> int =
  is_open == 1 ? depth + 1 : ((is_close == 1 && depth > 0) ? depth - 1 : depth);

fn arg_split_hit(is_comma: int, depth: int) -> int =
  (is_comma == 1 && depth == 0) ? 1 : 0;

fn arg_count_final(args_so_far: int, has_tail: int) -> int =
  (has_tail == 1 || args_so_far > 0) ? args_so_far + 1 : 0;

fn block_has_forbidden(has_for: int, has_while: int, has_switch: int, has_try: int, has_throw: int, has_var: int) -> int =
  (has_for == 1 || has_while == 1 || has_switch == 1 || has_try == 1 || has_throw == 1 || has_var == 1) ? 1 : 0;

fn if_kw_boundary(starts_if: int, at_end: int, next_is_ident: int) -> int =
  (starts_if == 1 && (at_end == 1 || next_is_ident == 0)) ? 1 : 0;

fn else_reject(starts_else: int, next_is_ident: int) -> int =
  (starts_else == 1 && next_is_ident == 0) ? 1 : 0;

fn guard_stmt_ok(has_cond: int, has_close: int, has_return: int, has_else_after: int) -> int =
  (has_cond == 1 && has_close == 1 && has_return == 1 && has_else_after == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? depth_step(a, b, c) :
  op == 1 ? arg_split_hit(a, b) :
  op == 2 ? arg_count_final(a, b) :
  op == 3 ? block_has_forbidden(a, b, c, d, e, f) :
  op == 4 ? if_kw_boundary(a, b, c) :
  op == 5 ? else_reject(a, b) :
  op == 6 ? guard_stmt_ok(a, b, c, d) :
  99;
