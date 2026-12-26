// Pure-GS port of src/cli.mjs:21626-21725 (W243)
// compareNativeContracts interface, probe, evidence & promise aggregation guards
fn fn_change_kind(same_ref: int, has_next: int, same_sig: int, pre_chg: int, post_chg: int) -> int =
  same_ref != 0 ? 0 :
  ((has_next == 0 || same_sig == 0) ? 1 :
  ((pre_chg == 0 && post_chg == 0) ? 0 : 2));

fn promise_probe_needed(post_chg: int, old_ens_len: int) -> int =
  (post_chg != 0 && old_ens_len != 0) ? 1 : 0;

fn evidence_status_map(ev_code: int) -> int =
  ev_code == 0 ? 1 : (ev_code == 1 ? 2 : 3);

fn promise_agg_status(has_promises: int, any_failed: int, all_proven: int) -> int =
  has_promises == 0 ? 0 : (any_failed != 0 ? 1 : (all_proven != 0 ? 2 : 3));

fn overall_compat_status(any_reg: int, all_pres: int) -> int =
  any_reg != 0 ? 1 : (all_pres != 0 ? 2 : 3);

fn alias_collision(occupied: int) -> int = occupied != 0 ? 1 : 0;

fn entries_nonempty(entries_len: int) -> int = entries_len != 0 ? 1 : 0;

fn probes_nonempty(probes_len: int) -> int = probes_len != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? fn_change_kind(a, b, c, d, e) :
  mode == 1 ? promise_probe_needed(a, b) :
  mode == 2 ? evidence_status_map(a) :
  mode == 3 ? promise_agg_status(a, b, c) :
  mode == 4 ? overall_compat_status(a, b) :
  mode == 5 ? alias_collision(a) :
  mode == 6 ? entries_nonempty(a) :
  mode == 7 ? probes_nonempty(a) :
  999;
