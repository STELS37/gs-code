// Pure-GS port of src/cli.mjs:21726-21825 (W245)
// copiedValueBytes, foldWorkspace, runNativeAffineFold admission & shortcut guards
fn copied_bigint_bytes(hex_len: int) -> int = 24 + (hex_len + 1) / 2;

fn copied_string_bytes(str_len: int) -> int = 24 + str_len * 2;

fn fold_workspace_bytes(input_bytes: int, per_worker: int, workers: int) -> int =
  input_bytes * 2 + per_worker * workers;

fn workers_param_ok(is_auto: int, is_safe: int, workers: int) -> int =
  (is_auto != 0 || (is_safe != 0 && workers >= 1)) ? 1 : 0;

fn fold_local_shortcut(limit: int, is_vec: int, const_tr: int, zero_mul: int, f_zero: int, z_off: int, fix_mul: int) -> int =
  (limit <= 1 || (is_vec != 0 ? (const_tr != 0 || zero_mul != 0) : (f_zero != 0 || (z_off != 0 && fix_mul != 0)))) ? 1 : 0;

fn parallel_fits(feasible: int, evicted_ns: int) -> int =
  (feasible != 0 && evicted_ns == 0) ? 1 : 0;

fn fold_flags(fixed_mul: int, zero_off: int) -> int =
  (fixed_mul != 0 ? 1 : 0) + (zero_off != 0 ? 2 : 0);

fn fold_exec_mode(n_len: int, has_plan: int) -> int =
  has_plan == 0 ? 0 : (n_len == 0 ? 1 : 2);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? copied_bigint_bytes(a) :
  mode == 1 ? copied_string_bytes(a) :
  mode == 2 ? fold_workspace_bytes(a, b, c) :
  mode == 3 ? workers_param_ok(a, b, c) :
  mode == 4 ? fold_local_shortcut(a, b, c, d, e, f, g) :
  mode == 5 ? parallel_fits(a, b) :
  mode == 6 ? fold_flags(a, b) :
  mode == 7 ? fold_exec_mode(a, b) :
  999;
