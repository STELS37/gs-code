// Pure-GS extraction: src/mcp-stdio.mjs:5786-5885 (autofix slice lowering, hole synthesis, keyword/operator/bool/param guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn slice_lowering_ok(has_slice: int, has_dot_dot: int) -> int =
  (has_slice != 0 && has_dot_dot != 0) ? 1 : 0;

fn hole_synthesis_ok(compile_ok: int, err_offset: int, hole_start: int) -> int =
  compile_ok != 0 ? 1 : (err_offset > hole_start ? 1 : 0);

fn vis_kw_kind(kind: int) -> int =
  (kind >= 1 && kind <= 4) ? kind : 0;

fn fn_kw_alias(kind: int) -> int =
  (kind == 1 || kind == 2) ? 1 : 0;

fn eq3_norm_kind(kind: int) -> int =
  kind == 1 ? 1 : (kind == 2 ? 2 : 0);

fn py_bool_kind(kind: int) -> int =
  (kind >= 1 && kind <= 3) ? kind : 0;

fn param_infer_needed(has_params: int, has_untyped: int, has_close_paren: int) -> int =
  (has_close_paren != 0 && has_params != 0 && has_untyped != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? slice_lowering_ok(a, b) :
  op == 1 ? hole_synthesis_ok(a, b, c) :
  op == 2 ? vis_kw_kind(a) :
  op == 3 ? fn_kw_alias(a) :
  op == 4 ? eq3_norm_kind(a) :
  op == 5 ? py_bool_kind(a) :
  op == 6 ? param_infer_needed(a, b, c) :
  99;
