// Pure-GS extraction: src/mcp-stdio.mjs:8186-8285 (predicate range, atom & median split guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn atom_self_cmp(is_param: int, left_eq_right: int, is_eq: int) -> int =
  (is_param != 0 && left_eq_right != 0) ? (is_eq != 0 ? 1 : 2) : 0;

fn atom_swap_params(is_eq: int, is_param: int, left_gt_right: int) -> int =
  (is_eq != 0 && is_param != 0 && left_gt_right != 0) ? 1 : 0;

fn pred_range_decide(is_lt: int, lo_sign: int, hi_sign: int) -> int =
  is_lt != 0 ? (hi_sign == 1 ? 1 : (lo_sign != 1 ? 2 : 0)) :
  ((lo_sign == 0 && hi_sign == 0) ? 1 : ((lo_sign == 2 || hi_sign == 1) ? 2 : 0));

fn affine_single_var_ok(is_affine: int, vars_len: int) -> int =
  (is_affine != 0 && vars_len == 1) ? 1 : 0;

fn affine_two_var_ok(is_affine: int, vars_len: int, c_zero: int, opp_coeff: int) -> int =
  (is_affine != 0 && vars_len == 2 && c_zero != 0 && opp_coeff != 0) ? 1 : 0;

fn balanced_mid(lo: int, hi: int) -> int =
  lo >= hi ? lo : ((lo + hi) / 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? atom_self_cmp(a, b, c) :
  op == 1 ? atom_swap_params(a, b, c) :
  op == 2 ? pred_range_decide(a, b, c) :
  op == 3 ? affine_single_var_ok(a, b) :
  op == 4 ? affine_two_var_ok(a, b, c, d) :
  op == 5 ? balanced_mid(a, b) : 0;
