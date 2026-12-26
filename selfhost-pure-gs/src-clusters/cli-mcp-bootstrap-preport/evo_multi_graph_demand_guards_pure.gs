// evo_multi_graph_demand_guards_pure.gs — src/evolution.mjs:16846-16945
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: allow_algebraic(dense, fanout, alg_dem, all_scal, has_joint) -> 1/0
// mode 2: allow_pointwise(pw_dem, dense, all_allowed, allow_alg, has_pw_cand) -> 1/0
// mode 3: snapshot_bytes(input_len) -> 32 + 16 * input_len
// mode 4: request_valid(has_fn, is_total, res_ok, params_ok) -> 1/0
// mode 5: env_err_route(is_arg_err) -> 1=abort_return, 0=rethrow
// mode 6: demand_dispatch(has_alg_val, allow_pw, pw_dem, has_pw) -> 1=algebraic, 2=pointwise, 3=continue
fn evo_allow_alg(dense: int, fanout: int, alg_d: int, all_s: int, has_jm: int) -> int =
  dense != 0 && fanout != 0 && alg_d != 0 && all_s != 0 && has_jm != 0 ? 1 : 0;

fn evo_allow_pw(pw_d: int, dense: int, all_a: int, allow_alg: int, has_pw: int) -> int =
  (pw_d != 0 || dense != 0) && all_a != 0 && (allow_alg != 0 || has_pw != 0) ? 1 : 0;

fn evo_snap_bytes(n: int) -> int =
  32 + 16 * n;

fn evo_req_valid(has_fn: int, is_tot: int, res_ok: int, par_ok: int) -> int =
  has_fn != 0 && is_tot != 0 && res_ok != 0 && par_ok != 0 ? 1 : 0;

fn evo_env_err(is_arg_err: int) -> int =
  is_arg_err != 0 ? 1 : 0;

fn evo_demand_disp(has_alg: int, allow_pw: int, pw_d: int, has_pw: int) -> int =
  has_alg != 0 ? 1
  : (allow_pw != 0 && pw_d != 0 && has_pw != 0) ? 2
  : 3;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_allow_alg(a, b, c, d, e)
  : mode == 2 ? evo_allow_pw(a, b, c, d, e)
  : mode == 3 ? evo_snap_bytes(a)
  : mode == 4 ? evo_req_valid(a, b, c, d)
  : mode == 5 ? evo_env_err(a)
  : mode == 6 ? evo_demand_disp(a, b, c, d)
  : 0;
