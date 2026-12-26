fn default_initial_conflict(has_override: int, has_prior: int, same_hash: int) -> int =
  has_override == 1 ? 0 : (has_prior == 1 ? (same_hash == 0 ? 1 : 0) : 0);

fn flow_param_ok(valid_name: int, is_native_type: int, duplicate: int) -> int =
  valid_name == 1 ? (is_native_type == 1 ? (duplicate == 0 ? 1 : 0) : 0) : 0;

fn flow_steps_nonempty(steps_len: int) -> int =
  steps_len > 0 ? 1 : 0;

fn flow_arg_count_ok(actuals_len: int, params_len: int) -> int =
  actuals_len == params_len ? 1 : 0;

fn flow_step_route(dynamic: int, count: int) -> int =
  count == 1 ? 0 : (dynamic == 1 ? 1 : (count > 1 ? 1 : 2));

fn flow_repeat_strategy(has_powered: int, general_recurrences: int, dynamic: int) -> int =
  has_powered == 1 ? 1 : (general_recurrences == 1 ? 2 : (dynamic == 1 ? 0 : 3));

fn flow_step_arg_mode(supplied_undef: int) -> int =
  supplied_undef == 1 ? 1 : 0;

fn flow_record_bytes(field_count: int, view_count: int) -> int =
  field_count + view_count;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? default_initial_conflict(a1, a2, a3) :
  (op == 2 ? flow_param_ok(a1, a2, a3) :
  (op == 3 ? flow_steps_nonempty(a1) :
  (op == 4 ? flow_arg_count_ok(a1, a2) :
  (op == 5 ? flow_step_route(a1, a2) :
  (op == 6 ? flow_repeat_strategy(a1, a2, a3) :
  (op == 7 ? flow_step_arg_mode(a1) :
  (op == 8 ? flow_record_bytes(a1, a2) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
