// cli_export_format_guards_pure.gs — src/cli.mjs:21226-21325
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: tune_format_ok(tune, is_js, is_opt) -> 1/0
// mode 2: linux_flag_ok(has_iso, has_self, has_obs, is_linux_exe) -> 1/0
// mode 3: modules_source_ok(has_reg, has_src, base_rev_ok, has_baseline) -> 1/0
// mode 4: mod_base_rev_ok(base_rev, rev, stored, has_ov, layout_rev) -> 1/0
// mode 5: rel_cert_ok(has_sel, rel_kind, has_fn, has_gidx, goal_ok) -> 1/0 (kind: 1=beh, 2=goal)
// mode 6: tune_req_ok(tune, has_store, has_wl, has_exp_c, has_fn) -> 1/0
fn cli_tune_fmt(t: int, js: int, opt: int) -> int =
  t == 0 || js != 0 || opt != 0 ? 1 : 0;

fn cli_lx_flag(iso: int, sf: int, ob: int, lx: int) -> int =
  (iso == 0 && sf == 0 && ob == 0) || lx != 0 ? 1 : 0;

fn cli_mod_src(hr: int, hs: int, bro: int, hb: int) -> int =
  !(hr != 0 && hs != 0) && bro != 0 && hb != 0 ? 1 : 0;

fn cli_mod_base(br: int, rev: int, st: int, ov: int, lr: int) -> int =
  br <= rev && (st == 0 || ov == 0 || br == lr) ? 1 : 0;

fn cli_rel_cert(hs: int, rk: int, hf: int, hg: int, gok: int) -> int =
  hs == 0 ? 0
  : rk == 1 ? (hf != 0 && hg == 0 ? 1 : 0)
  : rk == 2 ? (hg != 0 && hf == 0 && gok != 0 ? 1 : 0)
  : 0;

fn cli_tune_req(t: int, st: int, wl: int, ec: int, hf: int) -> int =
  t == 0 ? 1
  : st == 0 ? 0
  : wl != 0 ? (ec == 0 ? 1 : 0)
  : (hf != 0 ? 1 : 0);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_tune_fmt(a, b, c)
  : mode == 2 ? cli_lx_flag(a, b, c, d)
  : mode == 3 ? cli_mod_src(a, b, c, d)
  : mode == 4 ? cli_mod_base(a, b, c, d, e)
  : mode == 5 ? cli_rel_cert(a, b, c, d, e)
  : mode == 6 ? cli_tune_req(a, b, c, d, e)
  : 0;
