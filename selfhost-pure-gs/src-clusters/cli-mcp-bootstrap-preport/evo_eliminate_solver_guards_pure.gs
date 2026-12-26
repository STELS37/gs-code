// Pure-GS extraction: src/evolution.mjs:10846-10945 (eliminate, joint solver dispatch, scalar fallback, solveProductCoordinates return guard)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bound_exact_non_self(has_bound: int, is_exact: int, self_dep: int) -> int =
  (has_bound != 0 && is_exact != 0 && self_dep == 0) ? 1 : 0;

fn elim_pick_pivot(deg: int, best_deg: int) -> int =
  deg < best_deg ? 1 : 0;

fn joint_solver_enter(unresolved_len: int, has_multi_dep: int) -> int =
  (unresolved_len > 1 && has_multi_dep != 0) ? 1 : 0;

fn diff_solver_enter(has_multi_dep_non_eq: int) -> int =
  has_multi_dep_non_eq != 0 ? 1 : 0;

fn scalar_cand_accept(has_cand: int, dep_size: int) -> int =
  (has_cand != 0 && dep_size == 0) ? 1 : 0;

fn solve_return_ok(constructed: int, force_shape: int) -> int =
  (constructed != 0 || force_shape != 0) ? 1 : 0;

fn field_node_is_record(op_is_record: int) -> int =
  op_is_record != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bound_exact_non_self(a, b, c) :
  op == 1 ? elim_pick_pivot(a, b) :
  op == 2 ? joint_solver_enter(a, b) :
  op == 3 ? diff_solver_enter(a) :
  op == 4 ? scalar_cand_accept(a, b) :
  op == 5 ? solve_return_ok(a, b) :
  op == 6 ? field_node_is_record(a) : 0;
