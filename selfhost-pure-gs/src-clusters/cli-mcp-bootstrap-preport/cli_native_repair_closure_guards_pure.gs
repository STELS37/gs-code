// cli_native_repair_closure_guards_pure.gs — src/cli.mjs:20426-20525
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: exhausted_result(joint_exh, shared_def, goal_def, unresolved)
//         -> 1=topology, 2=occurrence, 3=goal-body, 4=not-established, 5=no-solution
// mode 2: budget_valid(cand, topo) -> 1=ok, 0=fail
// mode 3: spend_rem(budget, delta) -> max(0, budget - delta)
// mode 4: available(cand, topo) -> 1=avail, 0=exhausted
// mode 5: conflict_route(group_conflict, groups_len, conj_conflict) -> 1=group, 2=conj, 0=none
fn cli_exhausted_result(joint_exh: int, shared_def: int, goal_def: int, unresolved: int) -> int =
  joint_exh != 0 ? 1
  : shared_def != 0 ? 2
  : goal_def != 0 ? 3
  : unresolved != 0 ? 4
  : 5;

fn cli_budget_valid(cand: int, topo: int) -> int =
  cand >= 1 && topo >= 1 ? 1 : 0;

fn cli_spend_rem(budget: int, delta: int) -> int =
  budget > delta ? budget - delta : 0;

fn cli_available(cand: int, topo: int) -> int =
  cand > 0 && topo > 0 ? 1 : 0;

fn cli_conflict_route(grp_conf: int, groups_len: int, conj_conf: int) -> int =
  grp_conf != 0 ? 1
  : (groups_len > 1 && conj_conf != 0 ? 2 : 0);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_exhausted_result(a, b, c, d)
  : mode == 2 ? cli_budget_valid(a, b)
  : mode == 3 ? cli_spend_rem(a, b)
  : mode == 4 ? cli_available(a, b)
  : mode == 5 ? cli_conflict_route(a, b, c)
  : 0;
