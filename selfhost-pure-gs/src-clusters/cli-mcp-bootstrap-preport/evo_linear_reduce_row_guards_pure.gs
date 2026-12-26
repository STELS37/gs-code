// Pure-GS extraction: src/evolution.mjs:12246-12345 (reduceIneqRow/reduceEqRow/rhsBaseAndConst/pruneDominated guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn ineq_empty_status(rhs_is_int: int, rhs_neg: int) -> int =
  (rhs_is_int != 0 && rhs_neg != 0) ? 1 : 0;

fn eq_empty_status(rhs_is_int: int, rhs_nonzero: int) -> int =
  (rhs_is_int != 0 && rhs_nonzero != 0) ? 1 : 0;

fn ineq_gcd_action(g_gt_one: int, div_rhs_ok: int, scaled_upper: int) -> int =
  g_gt_one == 0 ? 0 :
  (div_rhs_ok != 0 ? 1 :
  (scaled_upper != 0 ? 2 : 0));

fn eq_gcd_action(g_gt_one: int, div_infeas: int, div_ok: int, scaled_exact: int) -> int =
  g_gt_one == 0 ? 0 :
  (div_infeas != 0 ? 1 :
  (div_ok != 0 ? 2 :
  (scaled_exact != 0 ? 3 : 4)));

fn bc_step_ok(aborted: int, steps: int) -> int =
  (aborted == 0 && steps < 64) ? 1 : 0;

fn prune_dom_action(has_bc: int, has_prev: int, new_lt_prev: int) -> int =
  has_bc == 0 ? 0 :
  (has_prev == 0 ? 1 :
  (new_lt_prev != 0 ? 2 : 3));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? ineq_empty_status(a, b) :
  op == 1 ? eq_empty_status(a, b) :
  op == 2 ? ineq_gcd_action(a, b, c) :
  op == 3 ? eq_gcd_action(a, b, c, d) :
  op == 4 ? bc_step_ok(a, b) :
  op == 5 ? prune_dom_action(a, b, c) : 0;
