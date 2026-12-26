// Pure-GS extraction: src/mcp-stdio.mjs:5386-5485 (classifyError tail + maskStringsAndComments + findMatchingDelim)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn err_tail_code(is_ms: int, is_fn: int, is_lex: int, is_ty: int, is_ar: int, is_pt: int, is_dp: int) -> int =
  is_ms == 1 ? 1 :
  (is_fn == 1 ? 2 :
  (is_lex == 1 ? 3 :
  (is_ty == 1 ? 4 :
  (is_ar == 1 ? 5 :
  (is_pt == 1 ? 6 :
  (is_dp == 1 ? 7 : 0))))));

fn dialect_lex_kind(is_eq3: int, is_dm: int, is_br: int, is_ar: int) -> int =
  is_eq3 == 1 ? 1 : (is_dm == 1 ? 2 : (is_br == 1 ? 3 : (is_ar == 1 ? 4 : 0)));

fn exp_type_hint(is_bool: int, is_int: int, is_text: int) -> int =
  is_bool == 1 ? 1 : (is_int == 1 ? 2 : (is_text == 1 ? 3 : 0));

fn mask_state_step(st: int, is_sl2: int, is_nl: int, is_qt: int, is_bs: int) -> int =
  st == 1 ? (is_nl == 1 ? 0 : 1) :
  (st == 2 ? (is_bs == 1 ? 3 : (is_qt == 1 ? 0 : 2)) :
  (st == 3 ? 2 :
  (is_sl2 == 1 ? 1 : (is_qt == 1 ? 2 : 0))));

fn delim_step(depth: int, is_open: int, is_close: int) -> int =
  is_open == 1 ? (depth + 1) : (is_close == 1 ? (depth > 0 ? depth - 1 : 0) : depth);

fn delim_matched(depth_before: int, is_close: int) -> int =
  (is_close == 1 && depth_before == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? err_tail_code(a, b, c, d, e, f, g) :
  op == 1 ? dialect_lex_kind(a, b, c, d) :
  op == 2 ? exp_type_hint(a, b, c) :
  op == 3 ? mask_state_step(a, b, c, d, e) :
  op == 4 ? delim_step(a, b, c) :
  op == 5 ? delim_matched(a, b) :
  99;
