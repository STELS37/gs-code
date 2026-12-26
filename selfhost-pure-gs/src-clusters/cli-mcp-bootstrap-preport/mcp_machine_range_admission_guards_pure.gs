// Pure-GS extraction: src/mcp-stdio.mjs:9386-9485 (machineFunction final guard, polynomial/exponent budgets, machineResultFits & call-admission closure guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn machine_fn_final_guard(obs_def: int, has_out_coord: int, res_is_int: int, all_params_int: int, len_ok: int, is_ctrl_region: int) -> int =
  ((obs_def == 1 && has_out_coord == 0) || res_is_int == 0 || all_params_int == 0 || len_ok == 0 || is_ctrl_region == 0) ? 9 : 1;

fn machine_poly_budget_ok(work: int, add_work: int) -> int =
  (work + add_work) > 100000 ? 9 : 1;

fn machine_range_exp_ok(exp: int) -> int =
  exp > 4096 ? 9 : 1;

fn machine_result_fits_guard(lo_ok: int, hi_ok: int, interp_kind: int) -> int =
  (interp_kind == 0 || interp_kind == 1) ? ((lo_ok == 1 && hi_ok == 1) ? 1 : 0) : 0;

fn call_closure_step_guard(has_fn: int, is_invocation: int, is_iteration: int, is_total: int) -> int =
  has_fn == 0 ? 9 :
  (is_invocation == 1 && is_iteration == 1 && is_total == 0) ? 2 :
  is_invocation == 1 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? machine_fn_final_guard(a, b, c, d, e, f) :
  op == 1 ? machine_poly_budget_ok(a, b) :
  op == 2 ? machine_range_exp_ok(a) :
  op == 3 ? machine_result_fits_guard(a, b, c) :
  op == 4 ? call_closure_step_guard(a, b, c, d) : 9;
