// Pure-GS zero-libc port of src/evolution.mjs import/export/require/new-URL scan guards (W96).
// Mirrors lines 4000-4107. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn import_from_step(b_depth:int, tok_kind:int, next_is_str:int) -> int =
  tok_kind == 1 ? 10 :
  (tok_kind == 2 ? (b_depth > 0 ? 11 : 20) :
  ((b_depth == 0 && tok_kind == 3) ? 20 :
  ((b_depth == 0 && tok_kind == 4) ? (next_is_str != 0 ? 30 : 40) : 0)));

fn export_head_guard(has_next:int, is_star:int, is_brace:int, is_type_brace:int, is_type_star:int) -> int =
  has_next == 0 ? 0 :
  ((is_star != 0 || is_brace != 0 || is_type_brace != 0 || is_type_star != 0) ? 1 : 0);

fn export_from_step(b_depth:int, tok_kind:int, next_is_from:int) -> int =
  tok_kind == 1 ? 10 :
  (tok_kind == 2 ? (b_depth > 0 ? (b_depth == 1 ? (next_is_from != 0 ? 30 : 20) : 11) : 20) :
  ((b_depth == 0 && tok_kind == 3) ? 20 :
  ((b_depth == 0 && tok_kind == 4) ? 30 : 0)));

fn require_guard(prev_dot:int, prev_fn_or_cls:int, next_kind:int, arg_is_str:int, after_ok:int) -> int =
  (prev_dot != 0 || prev_fn_or_cls != 0) ? 0 :
  ((next_kind == 1 || next_kind == 2) ? ((arg_is_str != 0 && after_ok != 0) ? 1 : 401) : 0);

fn new_url_head_guard(prev_dot:int, next_url:int, lparen:int) -> int =
  (prev_dot == 0 && next_url != 0 && lparen != 0) ? 1 : 0;

fn new_url_depth_step(tok_kind:int, depth:int) -> int =
  (tok_kind == 1 || tok_kind == 3 || tok_kind == 5) ? depth + 1 :
  ((tok_kind == 2 || tok_kind == 4 || tok_kind == 6) ? (depth > 0 ? depth - 1 : 0) : depth);

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? import_from_step(a0, a1, a2) :
  (op == 2 ? export_head_guard(a0, a1, a2, a3, a4) :
  (op == 3 ? export_from_step(a0, a1, a2) :
  (op == 4 ? require_guard(a0, a1, a2, a3, a4) :
  (op == 5 ? new_url_head_guard(a0, a1, a2) :
  (op == 6 ? new_url_depth_step(a0, a1) : 999)))));
