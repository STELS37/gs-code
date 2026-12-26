// Pure-GS extraction: src/mcp-stdio.mjs:5086-5185 (inferSimpleExprType + extractPartialContext guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn infer_expr_kind(is_dot: int, has_fld: int, is_call: int, has_fn_res: int, has_prim_res: int, has_var: int) -> int =
  (is_dot == 1 && has_fld == 1) ? 1 :
  ((is_call == 1 && has_fn_res == 1) ? 2 :
  ((is_call == 1 && has_prim_res == 1) ? 3 :
  (has_var == 1 ? 4 : 0)));

fn type_compound(kind: int, is_lparen: int) -> int =
  ((kind == 1 || kind == 2 || kind == 3) && is_lparen == 1) ? 1 : 0;

fn depth_step(depth: int, tok_kind: int) -> int =
  tok_kind == 1 ? (depth + 1) :
  (tok_kind == 2 ? (depth > 0 ? depth - 1 : 0) : depth);

fn decl_zone(target: int, decl_s: int, decl_e: int, tok_pos: int, has_body: int, tok_kind: int) -> int =
  (target < decl_s || target > decl_e) ? 0 :
  ((tok_kind == 1 && tok_pos >= target) ? 1 :
  ((tok_kind == 2 && tok_pos <= target) ? 2 :
  ((tok_kind == 3 && tok_pos <= target) ? 3 :
  ((tok_kind == 4 && has_body == 0 && tok_pos <= target) ? 4 : 5))));

fn let_infer_guard(is_let: int, has_ident: int, has_eq: int, tok_pos: int, target: int) -> int =
  (is_let == 1 && has_ident == 1 && has_eq == 1 && tok_pos < target) ? 1 : 0;

fn enclosing_match(has_enc: int, target: int, decl_s: int, decl_e: int) -> int =
  has_enc == 1 ? 1 : ((target >= decl_s && target <= decl_e) ? 2 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? infer_expr_kind(a, b, c, d, e, f) :
  op == 1 ? type_compound(a, b) :
  op == 2 ? depth_step(a, b) :
  op == 3 ? decl_zone(a, b, c, d, e, f) :
  op == 4 ? let_infer_guard(a, b, c, d, e) :
  op == 5 ? enclosing_match(a, b, c, d) :
  99;
