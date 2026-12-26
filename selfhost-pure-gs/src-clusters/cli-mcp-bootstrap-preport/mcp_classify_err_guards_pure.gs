// Pure-GS extraction: src/mcp-stdio.mjs:5286-5385 (validContinuationsAt callable filter + classifyError guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn callable_fn_match(has_exp: int, has_fn_res: int, res_eq: int) -> int =
  (has_exp == 0 || has_fn_res == 0 || res_eq == 1) ? 1 : 0;

fn prim_include(is_word_prim: int, ret_match: int, arg_match: int, empty_args: int, is_core: int) -> int =
  is_word_prim == 1 ? 0 :
  ((ret_match == 1 && (arg_match == 1 || empty_args == 1 || is_core == 1)) ? 1 : 0);

fn callable_cap(count: int) -> int =
  count > 16 ? 16 : count;

fn error_class_code(is_unk_fld: int, is_hole: int, is_unk_type: int, is_unk_sym: int) -> int =
  is_unk_fld == 1 ? 1 :
  (is_hole == 1 ? 2 :
  (is_unk_type == 1 ? 3 :
  (is_unk_sym == 1 ? 4 : 0)));

fn dialect_sym_kind(sym_id: int) -> int =
  sym_id == 1 ? 1 :
  (sym_id == 2 ? 2 :
  ((sym_id == 3 || sym_id == 4) ? 3 :
  (sym_id == 5 ? 4 : 0)));

fn alias_or_native(has_alias: int) -> int =
  has_alias == 1 ? 1 : 2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? callable_fn_match(a, b, c) :
  op == 1 ? prim_include(a, b, c, d, e) :
  op == 2 ? callable_cap(a) :
  op == 3 ? error_class_code(a, b, c, d) :
  op == 4 ? dialect_sym_kind(a) :
  op == 5 ? alias_or_native(a) :
  99;
