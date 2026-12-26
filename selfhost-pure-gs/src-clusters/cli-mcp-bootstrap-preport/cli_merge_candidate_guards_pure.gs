// cli_merge_candidate_guards_pure.gs — src/cli.mjs:20926-21025
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: handoff_gate(forgotten, blocked, has_hid, prev_only, has_prior, life_req) -> 1..5
// mode 2: merge_outcome(prev_only, checked_ok, verify_int, goals_ok, unpres_beh, lc_ok) -> 1..6
// mode 3: stale_err_route(is_stale_rev) -> 1=continue, 0=rethrow
// mode 4: context_rev_ok(has_expected, expected_rev, head_rev) -> 1/0
// mode 5: snapshot_found(is_head, has_checkout) -> 1/0
// mode 6: has_combined_conflict(is_conflict) -> 1=conflict, 0=ok
fn cli_handoff_gate(forg: int, blk: int, has_hid: int, prev_o: int, has_prior: int, life_req: int) -> int =
  forg > 0 ? 1
  : blk > 0 ? 2
  : (has_hid != 0 && prev_o == 0 && has_prior != 0) ? (life_req != 0 ? 3 : 4)
  : 5;

fn cli_merge_outcome(prev_o: int, chk_ok: int, v_int: int, g_ok: int, unpres: int, lc_ok: int) -> int =
  prev_o != 0 ? 1
  : chk_ok == 0 ? 2
  : (v_int != 0 && g_ok == 0) ? 3
  : (v_int != 0 && unpres != 0) ? 4
  : lc_ok == 0 ? 5
  : 6;

fn cli_stale_err(is_stale: int) -> int =
  is_stale != 0 ? 1 : 0;

fn cli_ctx_rev_ok(has_exp: int, exp_r: int, head_r: int) -> int =
  has_exp == 0 || exp_r == head_r ? 1 : 0;

fn cli_snap_found(is_head: int, has_co: int) -> int =
  is_head != 0 || has_co != 0 ? 1 : 0;

fn cli_conflict(is_c: int) -> int =
  is_c != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_handoff_gate(a, b, c, d, e, f)
  : mode == 2 ? cli_merge_outcome(a, b, c, d, e, f)
  : mode == 3 ? cli_stale_err(a)
  : mode == 4 ? cli_ctx_rev_ok(a, b, c)
  : mode == 5 ? cli_snap_found(a, b)
  : mode == 6 ? cli_conflict(a)
  : 0;
