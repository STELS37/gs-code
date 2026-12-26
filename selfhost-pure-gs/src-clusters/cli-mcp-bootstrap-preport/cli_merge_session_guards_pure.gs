// cli_merge_session_guards_pure.gs — src/cli.mjs:21426-21525
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: resume_merge(same_rev, conflict) -> 0=orig, 1=conflict, 2=combined
// mode 2: storage_act(is_compact) -> 1=compact, 2=stats
// mode 3: integrate_err(is_forgot) -> 1=forgot_ev, 0=rethrow
// mode 4: refresh_need(stored_rev, cur_rev) -> 1/0
// mode 5: close_guard(already_closing) -> 1/0
// mode 6: merge_sig_ok(cur_ok, cand_ok) -> 1/0
fn cli_rm_rt(sr: int, cf: int) -> int =
  sr != 0 ? 0
  : cf != 0 ? 1
  : 2;

fn cli_st_act(ic: int) -> int =
  ic != 0 ? 1 : 2;

fn cli_int_err(fg: int) -> int =
  fg != 0 ? 1 : 0;

fn cli_ref_nd(sr: int, cr: int) -> int =
  sr != cr ? 1 : 0;

fn cli_cls_gd(ac: int) -> int =
  ac == 0 ? 1 : 0;

fn cli_msig_ok(cu: int, ca: int) -> int =
  cu != 0 && ca != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_rm_rt(a, b)
  : mode == 2 ? cli_st_act(a)
  : mode == 3 ? cli_int_err(a)
  : mode == 4 ? cli_ref_nd(a, b)
  : mode == 5 ? cli_cls_gd(a)
  : mode == 6 ? cli_msig_ok(a, b)
  : 0;
