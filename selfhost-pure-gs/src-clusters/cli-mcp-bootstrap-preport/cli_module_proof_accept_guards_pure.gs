// cli_module_proof_accept_guards_pure.gs — src/cli.mjs:21126-21225
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: legacy_issue(failed, prev_prov, cur_prov, prev_call, cur_call) -> 1=issue, 0=ok
// mode 2: module_issue(cur_prov, cur_unck, postconds, covered) -> 1=issue, 0=ok
// mode 3: behavior_ok(is_preserved, unexpected_chg) -> 1/0
// mode 4: pub_route(leg_iss, mod_iss, beh_ok, proof_ok, lc_ok, publish) -> 0..5
// mode 5: intent_match(has_exp, matches) -> 1/0
// mode 6: accept_route(forgot, blocked, integrated, lc_req, lc_ok) -> 0..5
// mode 7: introduced_cnt(checked_len, prev_cnt) -> diff or 0
fn cli_leg_iss(failed: int, pp: int, cp: int, pc: int, cc: int) -> int =
  failed != 0 || (pp != 0 && cp == 0) || (pc != 0 && cc == 0) ? 1 : 0;

fn cli_mod_iss(cp: int, cu: int, post: int, cov: int) -> int =
  cp != 0 ? 0
  : cu != 0 && post == 0 && cov != 0 ? 0
  : 1;

fn cli_beh_ok(pres: int, unexp: int) -> int =
  pres != 0 && unexp == 0 ? 1 : 0;

fn cli_pub_route(li: int, mi: int, beh: int, pf: int, lc: int, pub: int) -> int =
  li != 0 || mi != 0 ? 0
  : beh == 0 ? 1
  : pf == 0 ? 2
  : lc == 0 ? 3
  : pub == 0 ? 4
  : 5;

fn cli_intent_ok(has_e: int, m: int) -> int =
  has_e == 0 || m != 0 ? 1 : 0;

fn cli_acc_route(fg: int, bl: int, intg: int, lcr: int, lco: int) -> int =
  fg != 0 ? 0
  : bl != 0 ? 1
  : intg != 0 && lcr != 0 ? 3
  : intg != 0 ? 2
  : lco == 0 ? 4
  : 5;

fn cli_intro_cnt(clen: int, pcnt: int) -> int =
  clen >= pcnt ? clen - pcnt : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_leg_iss(a, b, c, d, e)
  : mode == 2 ? cli_mod_iss(a, b, c, d)
  : mode == 3 ? cli_beh_ok(a, b)
  : mode == 4 ? cli_pub_route(a, b, c, d, e, f)
  : mode == 5 ? cli_intent_ok(a, b)
  : mode == 6 ? cli_acc_route(a, b, c, d, e)
  : mode == 7 ? cli_intro_cnt(a, b)
  : 0;
