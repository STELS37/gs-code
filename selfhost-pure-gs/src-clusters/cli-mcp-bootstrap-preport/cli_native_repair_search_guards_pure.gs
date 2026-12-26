// cli_native_repair_search_guards_pure.gs — src/cli.mjs:20326-20425
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: reuse_result(apply_ok, preview_ok) -> 0=incompatible, 1=solution, 2=continue
// mode 2: choices_order(has_samples, conjunction, prefer_struct) -> 0=constructive_only, 1=constructive_then_local, 2=local_first
// mode 3: local_yield_stop(is_goal_expr, attempts, max_cand, contract_rest, is_lit) -> 1=stop, 0=yield
// mode 4: budget_gate(attempts, max_cand) -> 1=ok, 0=exhausted
// mode 5: after_candidates(has_samples, max_sites) -> 2=not_established, 1=joint_search, 0=done
// mode 6: synth_outcome(status) status: 1=solution, 2=no_solution, other=unresolved -> 1, 2, 3
fn cli_reuse_result(apply_ok: int, preview_ok: int) -> int =
  apply_ok == 0 ? 0 : (preview_ok != 0 ? 1 : 2);

fn cli_choices_order(has_samples: int, conj: int, pref_struct: int) -> int =
  has_samples == 0 ? 0
  : (conj != 0 || pref_struct != 0) ? 2
  : 1;

fn cli_local_yield_stop(is_goal: int, attempts: int, max_cand: int, contract_rest: int, is_lit: int) -> int =
  (is_goal != 0 || attempts + 1 >= max_cand) ? 1
  : (contract_rest != 0 && (is_lit == 0 || attempts >= 4)) ? 1
  : 0;

fn cli_budget_gate(attempts: int, max_cand: int) -> int =
  attempts >= max_cand ? 0 : 1;

fn cli_after_cand(has_samples: int, max_sites: int) -> int =
  has_samples == 0 ? 2 : (max_sites > 1 ? 1 : 0);

fn cli_synth_outcome(status: int) -> int =
  status == 1 ? 1 : (status == 2 ? 2 : 3);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_reuse_result(a, b)
  : mode == 2 ? cli_choices_order(a, b, c)
  : mode == 3 ? cli_local_yield_stop(a, b, c, d, e)
  : mode == 4 ? cli_budget_gate(a, b)
  : mode == 5 ? cli_after_cand(a, b)
  : mode == 6 ? cli_synth_outcome(a)
  : 0;
