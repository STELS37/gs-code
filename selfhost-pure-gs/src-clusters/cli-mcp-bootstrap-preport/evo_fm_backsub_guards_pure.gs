// Pure-GS extraction: src/evolution.mjs:11946-12045 (nativeAffineProduct back-substitution guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bs_branch_mode(all_pos_unit: int, all_neg_unit: int) -> int =
  (all_pos_unit != 0 && all_neg_unit != 0) ? 0 :
  (all_neg_unit != 0 ? 1 : 2);

fn bs_both_unit_pick(lo_has_base: int, has_lo: int, hi_has_base: int, has_hi: int) -> int =
  (lo_has_base != 0 && has_lo != 0) ? 0 :
  ((hi_has_base != 0 && has_hi != 0) ? 1 : 2);

fn bs_neg_unit_pick(lo_has_base: int, lowers_len: int) -> int =
  (lo_has_base != 0 && lowers_len != 0) ? 1 : 0;

fn bs_pos_unit_pick(hi_has_base: int, uppers_len: int) -> int =
  (hi_has_base != 0 && uppers_len != 0) ? 1 : 0;

fn bs_dom_check(coeff_is_one: int, dominates_base: int) -> int =
  (coeff_is_one != 0 && dominates_base != 0) ? 1 : 0;

fn bs_eval_term_skip(j_eq_var: int, coeff_zero: int) -> int =
  (j_eq_var != 0 || coeff_zero != 0) ? 1 : 0;

fn bs_fallback_source(has_side_list: int) -> int =
  has_side_list != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bs_branch_mode(a, b) :
  op == 1 ? bs_both_unit_pick(a, b, c, d) :
  op == 2 ? bs_neg_unit_pick(a, b) :
  op == 3 ? bs_pos_unit_pick(a, b) :
  op == 4 ? bs_dom_check(a, b) :
  op == 5 ? bs_eval_term_skip(a, b) :
  op == 6 ? bs_fallback_source(a) : 0;
