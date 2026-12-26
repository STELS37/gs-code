// evo_owned_run_guards_pure.gs — src/evolution.mjs:17446-17545
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: rows_admit(rows_len) -> 1 if >= 2 else 0
// mode 2: arg_err_route(is_native_arg_err) -> 1=abandon, 0=rethrow
// mode 3: row_input_ok(is_arr, arr_len, has_admitted) -> 1/0
// mode 4: work_admit(force, worthwhile) -> 1/0
// mode 5: snapshot_bytes(arr_len) -> 32 + 16 * arr_len
// mode 6: can_exec_group(rows_len, is_ints_result, has_graph) -> 1/0
fn evo_rows_admit(n: int) -> int =
  n >= 2 ? 1 : 0;

fn evo_arg_err_route(is_arg_err: int) -> int =
  is_arg_err != 0 ? 1 : 0;

fn evo_row_input_ok(is_arr: int, arr_len: int, admitted: int) -> int =
  is_arr != 0 && arr_len > 0 && admitted != 0 ? 1 : 0;

fn evo_work_admit(force: int, worthwhile: int) -> int =
  force != 0 || worthwhile != 0 ? 1 : 0;

fn evo_snap_bytes(n: int) -> int =
  32 + 16 * n;

fn evo_can_exec_group(rows_len: int, is_ints: int, has_graph: int) -> int =
  (rows_len >= 2 && is_ints == 0) || has_graph != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_rows_admit(a)
  : mode == 2 ? evo_arg_err_route(a)
  : mode == 3 ? evo_row_input_ok(a, b, c)
  : mode == 4 ? evo_work_admit(a, b)
  : mode == 5 ? evo_snap_bytes(a)
  : mode == 6 ? evo_can_exec_group(a, b, c)
  : 0;
