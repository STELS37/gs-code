// Pure-GS extraction: src/mcp-stdio.mjs:5886-5985 (autofix param accept, pure block, if-ternary & semi-let guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn param_accept_ok(compile_ok: int, err_offset: int, target_end: int) -> int =
  compile_ok != 0 ? 1 : (err_offset > target_end ? 1 : 0);

fn block_rewrite_mode(has_eq: int, starts_semi: int) -> int =
  (has_eq != 0 ? 1 : 0) + (starts_semi == 0 ? 2 : 0);

fn close_delim_ok(close_idx1: int) -> int =
  close_idx1 != 0 ? 1 : 0;

fn if_ternary_ok(has_close: int, has_else: int, has_then: int, has_else_txt: int, brace_free: int) -> int =
  (has_close != 0 && has_else != 0 && has_then != 0 && has_else_txt != 0 && brace_free != 0) ? 1 : 0;

fn semi_let_ok(is_let_or_const: int, next_is_decl: int) -> int =
  (is_let_or_const != 0 && next_is_decl == 0) ? 1 : 0;

fn rule_priority(p1: int, p2: int, p3: int, p4: int, p5: int, p6: int, p7: int) -> int =
  p1 != 0 ? 1 :
  (p2 != 0 ? 2 :
  (p3 != 0 ? 3 :
  (p4 != 0 ? 4 :
  (p5 != 0 ? 5 :
  (p6 != 0 ? 6 :
  (p7 != 0 ? 7 : 0))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? param_accept_ok(a, b, c) :
  op == 1 ? block_rewrite_mode(a, b) :
  op == 2 ? close_delim_ok(a) :
  op == 3 ? if_ternary_ok(a, b, c, d, e) :
  op == 4 ? semi_let_ok(a, b) :
  op == 5 ? rule_priority(a, b, c, d, e, f, g) :
  99;
