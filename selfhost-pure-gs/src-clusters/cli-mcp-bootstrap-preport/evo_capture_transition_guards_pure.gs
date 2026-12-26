// evo_capture_transition_guards_pure.gs — src/evolution.mjs:17146-17245
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: capture_row_bytes(count, args_len) -> 0 if count==0 else 64 + 8*args_len + 64*count
// mode 2: reserve_ok(bytes, is_safe, status_reserved) -> 1/0
// mode 3: group_host_calls(rows_len, capture_calls) -> rows_len + 1 + capture_calls
// mode 4: scalar_arg_ok(seen_size, type_ok, op_ok, var_bound_ok) -> 1/0
// mode 5: chain_fn_ok(has_fn, res_ints, array_params, req_len) -> 1/0
// mode 6: chain_tail_ok(is_var, name_eq) -> 1/0
fn evo_cap_row_bytes(count: int, args_len: int) -> int =
  count == 0 ? 0 : 64 + 8 * args_len + 64 * count;

fn evo_reserve_ok(bytes: int, is_safe: int, reserved: int) -> int =
  bytes == 0 || (is_safe != 0 && reserved != 0) ? 1 : 0;

fn evo_group_calls(rows_len: int, cap_calls: int) -> int =
  rows_len + 1 + cap_calls;

fn evo_scalar_arg_ok(seen: int, type_ok: int, op_ok: int, bound_ok: int) -> int =
  seen <= 64 && type_ok != 0 && op_ok != 0 && bound_ok != 0 ? 1 : 0;

fn evo_chain_fn_ok(has_fn: int, res_ints: int, arr_params: int, req_len: int) -> int =
  has_fn != 0 && res_ints != 0 && arr_params == 1 && req_len == 0 ? 1 : 0;

fn evo_chain_tail_ok(is_var: int, name_eq: int) -> int =
  is_var != 0 && name_eq != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_cap_row_bytes(a, b)
  : mode == 2 ? evo_reserve_ok(a, b, c)
  : mode == 3 ? evo_group_calls(a, b)
  : mode == 4 ? evo_scalar_arg_ok(a, b, c, d)
  : mode == 5 ? evo_chain_fn_ok(a, b, c, d)
  : mode == 6 ? evo_chain_tail_ok(a, b)
  : 0;
