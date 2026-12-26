fn fanout_out_pos(lane: int, j: int, pitch: int) -> int =
  lane != 0 ? j + pitch * lane : j;

fn fanout_slot_pos(pitch: int, out_len: int, i: int) -> int =
  pitch * out_len + i;

fn fanout_slot_next_route(is_sample: int, is_bool: int, has_local_size: int, has_extent: int) -> int =
  is_sample != 0 ? 1 :
  (is_bool != 0 ? (has_extent != 0 ? 5 : 2) :
  (has_local_size != 0 ? (has_extent != 0 ? 6 : 4) :
  (has_extent != 0 ? 7 : 3)));

fn scalar_type_ok(is_int: int, is_bool: int) -> int =
  (is_int != 0 || is_bool != 0) ? 1 : 0;

fn scalar_term_array_ok(in_scope_arrays: int, is_state_arr: int, is_ints_get: int, idx_is_clock: int) -> int =
  (in_scope_arrays != 0 && (is_state_arr == 0 || is_ints_get == 0 || idx_is_clock != 0)) ? 1 : 0;

fn scalar_term_call_ok(callee_ok: int, req_len: int, all_scalar_params: int) -> int =
  (callee_ok != 0 && req_len == 0 && all_scalar_params != 0) ? 1 : 0;

fn scalar_term_op_ok(in_scalar_ops: int, is_arr_op: int, arr_ok: int, is_call: int, call_ok: int) -> int =
  is_arr_op != 0 ? (arr_ok != 0 ? 1 : 0) :
  (is_call != 0 ? (call_ok != 0 ? 1 : 0) :
  (in_scalar_ops != 0 ? 1 : 0));

fn native_scalar_region_ok(has_fn: int, term_ok: int) -> int =
  (has_fn != 0 && term_ok != 0) ? 1 : 0;

fn evo_fanout_emit_scalar(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? fanout_out_pos(a, b, c) :
  (op == 1 ? fanout_slot_pos(a, b, c) :
  (op == 2 ? fanout_slot_next_route(a, b, c, d) :
  (op == 3 ? scalar_type_ok(a, b) :
  (op == 4 ? scalar_term_array_ok(a, b, c, d) :
  (op == 5 ? scalar_term_call_ok(a, b, c) :
  (op == 6 ? scalar_term_op_ok(a, b, c, d, e) :
  native_scalar_region_ok(a, b))))))));
