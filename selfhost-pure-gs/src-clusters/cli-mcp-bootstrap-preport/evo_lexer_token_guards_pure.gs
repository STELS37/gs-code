// Pure-GS zero-libc port of src/evolution.mjs lexer token & template/regex guards (W94).
// Mirrors lines 3801-3898. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn tpl_tail_char_action(ch:int, next_ch:int) -> int =
  ch == 92 ? 1 :
  ((ch == 36 && next_ch == 123) ? 2 :
  (ch == 96 ? 3 : 0));

fn tpl_exit_guard(has_expr:int, closed:int) -> int =
  has_expr != 0 ? 1 : (closed == 0 ? 201 : 0);

fn regex_char_action(ch:int, in_class:int) -> int =
  (ch == 10 || ch == 13) ? 1 :
  (ch == 92 ? 2 :
  (ch == 91 ? 3 :
  (ch == 93 ? 4 :
  ((ch == 47 && in_class == 0) ? 5 : 0))));

fn is_ident_part_code(ch:int) -> int =
  ((ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95 || ch == 36) ? 1 : 0;

fn number_char_action(ch:int, next_ch:int) -> int =
  ((ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95) ? 1 :
  ((ch == 46 && next_ch != 46) ? 1 : 0);

fn punct_token_len(c0:int, c1:int, c2:int) -> int =
  ((c0 == 46 && c1 == 46 && c2 == 46) ||
   (c0 == 61 && c1 == 61 && c2 == 61) ||
   (c0 == 33 && c1 == 61 && c2 == 61) ||
   (c0 == 62 && c1 == 62 && c2 == 62)) ? 3 :
  (((c0 == 61 && c1 == 62) || (c0 == 63 && c1 == 46) ||
    (c0 == 43 && c1 == 43) || (c0 == 45 && c1 == 45) ||
    (c0 == 38 && c1 == 38) || (c0 == 124 && c1 == 124) ||
    (c0 == 63 && c1 == 63) || (c0 == 61 && c1 == 61) ||
    (c0 == 33 && c1 == 61) || (c0 == 60 && c1 == 61) ||
    (c0 == 62 && c1 == 61) || (c0 == 43 && c1 == 61) ||
    (c0 == 45 && c1 == 61) || (c0 == 42 && c1 == 61) ||
    (c0 == 47 && c1 == 61) || (c0 == 37 && c1 == 61) ||
    (c0 == 60 && c1 == 60) || (c0 == 62 && c1 == 62)) ? 2 : 1);

fn tpl_eof_guard(stack_len:int) -> int =
  stack_len > 0 ? 701 : 0;

fn token_predicate(kind:int, tok_type:int, val_code:int) -> int =
  kind == 0 ? ((tok_type == 1 || tok_type == 2) ? 1 : 0) :
  (kind == 1 ? ((tok_type == 3 && (val_code == 1 || val_code == 2)) ? 1 : 0) : 801);

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? tpl_tail_char_action(a0, a1) :
  (op == 2 ? tpl_exit_guard(a0, a1) :
  (op == 3 ? regex_char_action(a0, a1) :
  (op == 4 ? is_ident_part_code(a0) :
  (op == 5 ? number_char_action(a0, a1) :
  (op == 6 ? punct_token_len(a0, a1, a2) :
  (op == 7 ? tpl_eof_guard(a0) :
  (op == 8 ? token_predicate(a0, a1, a2) : 999)))))));
