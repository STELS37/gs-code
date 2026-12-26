// cli_session_preview_verify_guards_pure.gs — src/cli.mjs:21026-21125
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: define_task_route(has_task_id, has_goals) -> 1=throw_both, 2=lookup, 3=compile_new
// mode 2: preview_xor_ok(has_ops, has_source) -> 1/0
// mode 3: source_view_ok(has_source_view, has_source) -> 1/0
// mode 4: publish_args_ok(publish, has_cand, has_goals_h, has_own, has_rel) -> 1/0
// mode 5: pinned_match_ok(rev_eq, root_eq, has_layout) -> 1/0
// mode 6: expected_id_ok(cand_ok, goals_ok, own_ok) -> 1/0
fn cli_define_task(has_tid: int, has_g: int) -> int =
  has_tid != 0 ? (has_g != 0 ? 1 : 2) : 3;

fn cli_preview_xor(has_ops: int, has_src: int) -> int =
  (has_ops != 0 ? 1 : 0) != (has_src != 0 ? 1 : 0) ? 1 : 0;

fn cli_src_view_ok(has_sv: int, has_src: int) -> int =
  has_sv == 0 || has_src != 0 ? 1 : 0;

fn cli_publish_ok(pub: int, cand: int, gh: int, own: int, rel: int) -> int =
  pub == 0 || (cand != 0 && gh != 0 && own != 0 && rel != 0) ? 1 : 0;

fn cli_pinned_ok(rev_eq: int, root_eq: int, has_l: int) -> int =
  rev_eq != 0 && root_eq != 0 && has_l != 0 ? 1 : 0;

fn cli_expected_id_ok(c_ok: int, g_ok: int, o_ok: int) -> int =
  c_ok != 0 && g_ok != 0 && o_ok != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_define_task(a, b)
  : mode == 2 ? cli_preview_xor(a, b)
  : mode == 3 ? cli_src_view_ok(a, b)
  : mode == 4 ? cli_publish_ok(a, b, c, d, e)
  : mode == 5 ? cli_pinned_ok(a, b, c)
  : mode == 6 ? cli_expected_id_ok(a, b, c)
  : 0;
