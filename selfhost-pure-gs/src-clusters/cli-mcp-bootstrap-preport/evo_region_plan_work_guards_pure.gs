// evo_region_plan_work_guards_pure.gs — src/evolution.mjs:16546-16645
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: region_precheck(result_ok, array_count, params_ok, is_total) -> 1=ok, 0=skip
// mode 2: fn_allowed(has_req, ints_params, params_ok, result_ok, ops_ok) -> 1=ok, 0=skip
// mode 3: work_worthwhile(iterations, copies) -> 1=native, 0=ref
// mode 4: variant_err_route(is_rec_buf_err, is_wasm_compile_err) -> 1=unsupported, 0=rethrow
// mode 5: inspect_budget_ok(inspected) -> 1=continue, 0=stop (>=512)
fn evo_region_precheck(res_ok: int, arr_cnt: int, params_ok: int, is_total: int) -> int =
  res_ok != 0 && arr_cnt == 1 && params_ok != 0 && is_total != 0 ? 1 : 0;

fn evo_fn_allowed(has_req: int, ints_p: int, params_ok: int, res_ok: int, ops_ok: int) -> int =
  has_req == 0 && ints_p <= 1 && params_ok != 0 && res_ok != 0 && ops_ok != 0 ? 1 : 0;

fn evo_work_worth(iters: int, copies: int) -> int =
  iters >= 2048 || (copies >= 131072 && iters >= 64) ? 1 : 0;

fn evo_var_err_route(is_rb: int, is_wc: int) -> int =
  is_rb != 0 || is_wc != 0 ? 1 : 0;

fn evo_inspect_ok(inspected: int) -> int =
  inspected < 512 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_region_precheck(a, b, c, d)
  : mode == 2 ? evo_fn_allowed(a, b, c, d, e)
  : mode == 3 ? evo_work_worth(a, b)
  : mode == 4 ? evo_var_err_route(a, b)
  : mode == 5 ? evo_inspect_ok(a)
  : 0;
