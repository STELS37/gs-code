// cli_active_goal_search_guards_pure.gs — src/cli.mjs:20526-20625
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: entry_dispatch(has_mem, has_task, stale_rev, historical, snap_total)
//         -> 1=direct_run, 2=deferred_pub, 3=active_loop
// mode 2: found_status_ok(status) status: 1=solution, 2=already_achieved -> 1, else 0
// mode 3: lifecycle_err_route(is_stale_rev) -> 1=deferred_to_pub, 0=rethrow
// mode 4: extend_step(extended, has_conflict, available) -> 1=no_add, 2=conflict, 3=exhausted, 4=next_round
// mode 5: brief_shortcut(is_brief, checked_proven) -> 1=brief, 2=full
fn cli_entry_disp(has_mem: int, has_task: int, stale_rev: int, hist: int, snap_tot: int) -> int =
  (has_mem == 0 || has_task == 0) ? 1
  : (stale_rev != 0 && hist == 0) ? 2
  : (snap_tot == 0 && hist == 0) ? 1
  : 3;

fn cli_found_ok(status: int) -> int =
  status == 1 || status == 2 ? 1 : 0;

fn cli_lc_err_route(is_stale: int) -> int =
  is_stale != 0 ? 1 : 0;

fn cli_extend_step(ext: int, has_conf: int, avail: int) -> int =
  ext == 0 ? 1
  : has_conf != 0 ? 2
  : avail == 0 ? 3
  : 4;

fn cli_brief_sc(is_brief: int, proven: int) -> int =
  is_brief != 0 && proven != 0 ? 1 : 2;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_entry_disp(a, b, c, d, e)
  : mode == 2 ? cli_found_ok(a)
  : mode == 3 ? cli_lc_err_route(a)
  : mode == 4 ? cli_extend_step(a, b, c)
  : mode == 5 ? cli_brief_sc(a, b)
  : 0;
