// evo_owned_region_guards_pure.gs — src/evolution.mjs:17046-17145
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: err_route(is_range_err, is_wasm_rt_err) -> 1=continue, 0=rethrow
// mode 2: try_multi_graph_admit(multi, pw_dem, dense_fus, pw_cand, alg_dem, joint) -> 1/0
// mode 3: owned_input_ok(is_arr, is_persist, len) -> 1/0
// mode 4: work_admit(force, worthwhile) -> 1/0
// mode 5: output_route(is_collection, is_persist) -> 1=persist, 2=freeze, 3=scalar
// mode 6: same_seq_len_ok(same_ref, len_a, len_b) -> 1/0
fn evo_err_route(is_range: int, is_rt: int) -> int =
  is_range != 0 || is_rt != 0 ? 1 : 0;

fn evo_multi_admit(multi: int, pw_d: int, dense_f: int, pw_c: int, alg_d: int, joint: int) -> int =
  multi != 0 || ((pw_d != 0 || dense_f != 0) && pw_c != 0) || (dense_f != 0 && alg_d != 0 && joint != 0) ? 1 : 0;

fn evo_owned_input_ok(is_arr: int, is_pers: int, n: int) -> int =
  (is_arr != 0 || is_pers != 0) && n > 0 ? 1 : 0;

fn evo_work_admit(force: int, worthwhile: int) -> int =
  force != 0 || worthwhile != 0 ? 1 : 0;

fn evo_output_route(is_coll: int, is_pers: int) -> int =
  is_coll != 0 ? (is_pers != 0 ? 1 : 2) : 3;

fn evo_same_seq_len(same_ref: int, la: int, lb: int) -> int =
  same_ref != 0 || la == lb ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_err_route(a, b)
  : mode == 2 ? evo_multi_admit(a, b, c, d, e, f)
  : mode == 3 ? evo_owned_input_ok(a, b, c)
  : mode == 4 ? evo_work_admit(a, b)
  : mode == 5 ? evo_output_route(a, b)
  : mode == 6 ? evo_same_seq_len(a, b, c)
  : 0;
