// Pure-GS extraction: src/mcp-stdio.mjs:5686-5785 (inferParamTypeFromBody + autoFixNativeSource sanitizer guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn if_chain_complete(is_ok: int, branch_count: int, has_else: int, end_valid: int) -> int =
  (is_ok == 1 && branch_count > 0 && has_else == 1 && end_valid == 1) ? 1 : 0;

fn param_type_infer(is_text_fn: int, is_text_method: int, is_ints_fn: int, is_bool_op: int) -> int =
  (is_text_fn == 1 || is_text_method == 1) ? 1 : (is_ints_fn == 1 ? 2 : (is_bool_op == 1 ? 3 : 0));

fn think_strip_mode(has_think: int, after_has_fn: int, before_has_fn: int) -> int =
  has_think == 0 ? 0 : (after_has_fn == 1 ? 1 : (before_has_fn == 1 ? 2 : 0));

fn fence_strip_mode(has_fenced: int, has_stray_tick: int) -> int =
  has_fenced == 1 ? 1 : (has_stray_tick == 1 ? 2 : 0);

fn trailing_junk_strip(last_semi_found: int, before_end: int, trailing_len: int, starts_brace: int, starts_comment: int) -> int =
  (last_semi_found == 1 && before_end == 1 && trailing_len > 0 && starts_brace == 0 && starts_comment == 0) ? 1 : 0;

fn dup_semi_collapse(has_dup_semi: int) -> int =
  has_dup_semi == 1 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? if_chain_complete(a, b, c, d) :
  op == 1 ? param_type_infer(a, b, c, d) :
  op == 2 ? think_strip_mode(a, b, c) :
  op == 3 ? fence_strip_mode(a, b) :
  op == 4 ? trailing_junk_strip(a, b, c, d, e) :
  op == 5 ? dup_semi_collapse(a) :
  99;
