// Pure-GS extraction: src/evolution.mjs:9846-9945 (projected body, bound choice & exactValue guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn group_skip_action(piecewise_only: int, has_scaled: int, has_exact: int, has_eff: int) -> int =
  (piecewise_only != 0 && has_scaled != 0 && has_exact == 0) ? 2 :
  ((has_exact == 0 && has_eff == 0) ? 1 : 0);

fn fallback_is_lower(used_scaled_lower: int, used_extremal_lower: int) -> int =
  (used_scaled_lower != 0 || used_extremal_lower != 0) ? 1 : 2;

fn check_lower_flag(used_scaled_lower: int, used_extremal_upper: int) -> int =
  (used_scaled_lower != 0 || used_extremal_upper != 0) ? 1 : 0;

fn choose_bound_side(eff_lower_size: int, eff_upper_size: int) -> int =
  eff_lower_size <= eff_upper_size ? 1 : 2;

fn replace_body_direct(piecewise_only: int, synthetic_baseline: int, gi: int) -> int =
  (piecewise_only != 0 && synthetic_baseline != 0 && gi == 0) ? 1 : 0;

fn int_cmp_eligible(is_cmp_op: int, args_len: int, all_int: int) -> int =
  (is_cmp_op != 0 && args_len == 2 && all_int != 0) ? 1 : 0;

fn exact_value_side(is_eq: int, lhs_is_var: int, rhs_dep: int, rhs_is_var: int, lhs_dep: int) -> int =
  is_eq == 0 ? 0 :
  ((lhs_is_var != 0 && rhs_dep == 0) ? 1 :
  ((rhs_is_var != 0 && lhs_dep == 0) ? 2 : 3));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? group_skip_action(a, b, c, d) :
  op == 1 ? fallback_is_lower(a, b) :
  op == 2 ? check_lower_flag(a, b) :
  op == 3 ? choose_bound_side(a, b) :
  op == 4 ? replace_body_direct(a, b, c) :
  op == 5 ? int_cmp_eligible(a, b, c) :
  op == 6 ? exact_value_side(a, b, c, d, e) :
  99;
