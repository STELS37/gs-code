// Pure-GS extraction: src/evolution.mjs:11546-11645 (nativeDifferenceProduct relaxation/reachability + FM limit guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn diff_other_ok(others_len: int, is_self: int, affine_coeff_is_one: int, affine_deps_size: int) -> int =
  others_len == 0 ? 1 :
  ((others_len == 1 && is_self == 0 && affine_coeff_is_one != 0 && affine_deps_size == 0) ? 1 : 0);

fn diff_edge_dirs(bound_kind: int) -> int =
  bound_kind == 1 ? 1 : (bound_kind == 2 ? 2 : 3);

fn diff_relax_budget_ok(seed_edges_len: int, rounds: int, residual_len: int, local_len: int) -> int =
  (seed_edges_len + (rounds > 0 ? rounds : 0) * residual_len) <= (32 * (local_len + seed_edges_len + 1)) ? 1 : 0;

fn diff_reach_route(preserve_baseline: int, reach_in: int, reach_out: int) -> int =
  preserve_baseline != 0 ? 0 : (reach_in != 0 ? 1 : (reach_out != 0 ? 2 : 3));

fn diff_component_continue(supported: int, edges_len: int) -> int =
  (supported != 0 && edges_len > 0) ? 1 : 0;

fn fm_const_limit_ok(vars_len: int, cons_len: int, new_pairs_len: int) -> int =
  (vars_len <= 16 && cons_len <= 192 && new_pairs_len <= 128) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? diff_other_ok(a, b, c, d) :
  op == 1 ? diff_edge_dirs(a) :
  op == 2 ? diff_relax_budget_ok(a, b, c, d) :
  op == 3 ? diff_reach_route(a, b, c) :
  op == 4 ? diff_component_continue(a, b) :
  op == 5 ? fm_const_limit_ok(a, b, c) : 0;
