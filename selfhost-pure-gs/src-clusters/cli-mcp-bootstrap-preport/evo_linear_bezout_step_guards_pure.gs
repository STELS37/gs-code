// Pure-GS extraction: src/evolution.mjs:12546-12645 (Bezout unimodular step & activeVars guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn best_pair_ok(has_best_pair: int) -> int =
  has_best_pair != 0 ? 1 : 0;

fn active_vars_cap_ok(active_size: int, max_vars: int) -> int =
  active_size <= max_vars + 4 ? 1 : 0;

fn unimodular_det_ok(ua: int, wb_mag: int, wb_neg: int) -> int =
  wb_neg != 0 ? (ua == wb_mag + 1 ? 1 : 0) :
  (ua + wb_mag == 1 ? 1 : 0);

fn pair_coeff_reduced_ok(c1: int, c2: int, g: int) -> int =
  (g > 0 && (c1 % g) == 0 && (c2 % g) == 0) ? 1 : 0;

fn ineq_rebuild_action(is_infeas: int, is_unsupported: int, is_dup: int) -> int =
  is_infeas != 0 ? 1 :
  ((is_unsupported != 0 || is_dup != 0) ? 2 : 3);

fn dioph_step_continue(has_pair: int, cap_ok: int) -> int =
  (has_pair != 0 && cap_ok != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? best_pair_ok(a) :
  op == 1 ? active_vars_cap_ok(a, b) :
  op == 2 ? unimodular_det_ok(a, b, c) :
  op == 3 ? pair_coeff_reduced_ok(a, b, c) :
  op == 4 ? ineq_rebuild_action(a, b, c) :
  op == 5 ? dioph_step_continue(a, b) : 0;
