// Pure-GS extraction: src/evolution.mjs:13446-13545 (boolean if-rules, branch merge & guard factoring)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bool_if_rule(t_is_lit: int, t_val: int, f_is_lit: int, f_val: int) -> int =
  (t_is_lit != 0 && t_val != 0 && f_is_lit != 0 && f_val == 0) ? 1 :
  (t_is_lit != 0 && t_val == 0 && f_is_lit != 0 && f_val != 0) ? 2 :
  (t_is_lit != 0 && t_val != 0) ? 3 :
  (f_is_lit != 0 && f_val == 0) ? 4 :
  (t_is_lit != 0 && t_val == 0) ? 5 :
  (f_is_lit != 0 && f_val != 0) ? 6 : 0;

fn if_merge_dup_branch(f_is_if: int, same_t_f1: int, t_is_if: int, same_f_t2: int) -> int =
  (f_is_if != 0 && same_t_f1 != 0) ? 1 :
  (t_is_if != 0 && same_f_t2 != 0) ? 2 : 0;

fn if_factor_and_kind(c_is_and: int, f_is_if: int, fc_is_and: int, same_g_fc0: int, same_g_fc: int) -> int =
  (c_is_and == 0 || f_is_if == 0) ? 0 :
  (fc_is_and != 0 && same_g_fc0 != 0) ? 1 :
  same_g_fc != 0 ? 2 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bool_if_rule(a, b, c, d) :
  op == 1 ? if_merge_dup_branch(a, b, c, d) :
  op == 2 ? if_factor_and_kind(a, b, c, d, e) : 0;
