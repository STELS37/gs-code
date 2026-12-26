fn pw_step_sig_ok(has_step: int, req_len: int, is_total: int, p0_ok: int, p1_int: int, res_ok: int) -> int =
  (has_step != 0 && req_len == 0 && is_total != 0 && p0_ok != 0 && p1_int != 0 && res_ok != 0) ? 1 : 0;

fn pw_update_route(seen: int, is_state_var: int, is_if_scalar: int, is_valid_ints_set: int) -> int =
  seen != 0 ? 1 : (is_state_var != 0 ? 2 : (is_if_scalar != 0 ? 3 : (is_valid_ints_set != 0 ? 4 : 0)));

fn pw_stage_header_ok(has_owner: int, res_ints: int, is_total: int, op_allowed: int) -> int =
  (has_owner != 0 && res_ints != 0 && is_total != 0 && op_allowed != 0) ? 1 : 0;

fn pw_geometry_ok(is_ints: int, is_outer_var: int, is_ints_len: int, scalar_ok: int, args_ok: int) -> int =
  is_ints != 0 ? (is_outer_var != 0 ? 1 : 0) :
  (is_ints_len != 0 ? (args_ok != 0 ? 1 : 0) :
  ((scalar_ok != 0 && args_ok != 0) ? 1 : 0));

fn pw_candidate_entry_ok(has_fn: int, res_allowed: int, has_ints_param: int) -> int =
  (has_fn != 0 && res_allowed != 0 && has_ints_param != 0) ? 1 : 0;

fn pw_exec_tick_ok(steps: int) -> int =
  (steps + 1) <= 32768 ? 1 : 0;

fn pw_exec_ints_get_in_bounds(idx: int, length: int) -> int =
  (idx >= 0 && idx < length) ? 1 : 0;

fn pw_exec_call_ok(has_fn: int, req_len: int, res_scalar: int, args_ok: int) -> int =
  (has_fn != 0 && req_len == 0 && res_scalar != 0 && args_ok != 0) ? 1 : 0;

fn evo_pointwise_stage(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? pw_step_sig_ok(a, b, c, d, e, f) :
  (op == 1 ? pw_update_route(a, b, c, d) :
  (op == 2 ? pw_stage_header_ok(a, b, c, d) :
  (op == 3 ? pw_geometry_ok(a, b, c, d, e) :
  (op == 4 ? pw_candidate_entry_ok(a, b, c) :
  (op == 5 ? pw_exec_tick_ok(a) :
  (op == 6 ? pw_exec_ints_get_in_bounds(a, b) :
  pw_exec_call_ok(a, b, c, d))))))));
