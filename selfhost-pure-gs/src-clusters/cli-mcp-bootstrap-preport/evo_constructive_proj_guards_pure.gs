// Pure-GS extraction: src/evolution.mjs:13346-13445 (ints_get & variant is_case projection folding guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn ints_get_in_bounds(idx: int, len: int) -> int =
  idx < len ? 1 : 0;

fn ints_get_if_pushdown(t_is_ints: int, f_is_ints: int) -> int =
  (t_is_ints != 0 || f_is_ints != 0) ? 1 : 0;

fn variant_is_case(tag_eq: int) -> int =
  tag_eq != 0 ? 1 : 0;

fn variant_if_pushdown(t_is_var: int, f_is_var: int) -> int =
  (t_is_var != 0 || f_is_var != 0) ? 1 : 0;

fn is_case_eligible(args_len: int, arg1_lit: int) -> int =
  (args_len == 2 && arg1_lit != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? ints_get_in_bounds(a, b) :
  op == 1 ? ints_get_if_pushdown(a, b) :
  op == 2 ? variant_is_case(a) :
  op == 3 ? variant_if_pushdown(a, b) :
  op == 4 ? is_case_eligible(a, b) : 0;
