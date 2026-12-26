// cli_shared_repair_comp_guards_pure.gs — src/cli.mjs:20626-20725
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: shared_entry_route(no_task_goals, no_work_or_noreuse, no_task)
//         -> 1=contract_restore, 2=direct_search, 3=exclusive_work
// mode 2: contract_empty_result(unresolved_len) -> 1=not_established, 2=already_achieved
// mode 3: comp_status(checked_proven, task_goal_fail, behav_fail)
//         -> 1=unproven, 2=unproven_intent, 3=unproven_behavior, 4=proven
// mode 4: synth_seed_route(has_prog, merged) -> 0=no_seed, 1=seed_ok, 2=conflicts
// mode 5: vacuous_check(is_call_precond, status_unreachable) -> 1=omit_vacuous, 0=keep
fn cli_shared_entry(no_tg: int, no_wr: int, no_task: int) -> int =
  no_tg != 0 ? 1
  : (no_wr != 0 || no_task != 0) ? 2
  : 3;

fn cli_contract_empty(unres_len: int) -> int =
  unres_len > 0 ? 1 : 2;

fn cli_comp_status(proven: int, goal_fail: int, behav_fail: int) -> int =
  proven == 0 ? 1
  : goal_fail != 0 ? 2
  : behav_fail != 0 ? 3
  : 4;

fn cli_synth_seed(has_prog: int, merged: int) -> int =
  has_prog == 0 ? 0 : (merged != 0 ? 1 : 2);

fn cli_vacuous(is_cp: int, unreach: int) -> int =
  is_cp != 0 && unreach != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_shared_entry(a, b, c)
  : mode == 2 ? cli_contract_empty(a)
  : mode == 3 ? cli_comp_status(a, b, c)
  : mode == 4 ? cli_synth_seed(a, b)
  : mode == 5 ? cli_vacuous(a, b)
  : 0;
