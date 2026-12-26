fn seq_get_in_bounds(index: int, values_len: int) -> int =
  index < values_len ? 1 : 0;

fn ints_op_route(is_ints_op: int, has_aliases: int, is_native_seq: int) -> int =
  (is_ints_op == 1 && has_aliases == 1 && is_native_seq == 1) ? 1 : 0;

fn eval_record_useful(reads_size: int, deps_len: int, any_non_whole: int) -> int =
  (reads_size < deps_len || any_non_whole == 1) ? 1 : 0;

fn propagate_precheck_ok(is_closed: int, is_patch_obj: int, all_fields_known: int) -> int =
  (is_closed == 0 && is_patch_obj == 1 && all_fields_known == 1) ? 1 : 0;

fn propagate_obs_reuse_hit(has_prior: int, valid_ok: int) -> int =
  (has_prior == 1 && valid_ok == 1) ? 1 : 0;

fn propagate_delta_route(output: int, view_allowed: int, compact_values: int, is_rec_type: int, compact_seq: int, is_seq_type: int) -> int =
  (output == 0 || view_allowed == 0) ? 0 :
  (compact_values == 1 && is_rec_type == 1) ? 1 :
  (compact_seq == 1 && is_seq_type == 1) ? 2 : 3;

fn propagate_reused_count(ordered_len: int, evaluated: int) -> int =
  ordered_len >= evaluated ? (ordered_len - evaluated) : 0;

fn propagate_should_rollback(has_error: int, is_commit: int) -> int =
  (has_error == 1 && is_commit == 1) ? 1 : 0;

fn mcp_native_projection_propagate_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? seq_get_in_bounds(a, b) :
  op == 2 ? ints_op_route(a, b, c) :
  op == 3 ? eval_record_useful(a, b, c) :
  op == 4 ? propagate_precheck_ok(a, b, c) :
  op == 5 ? propagate_obs_reuse_hit(a, b) :
  op == 6 ? propagate_delta_route(a, b, c, d, e, f) :
  op == 7 ? propagate_reused_count(a, b) :
  op == 8 ? propagate_should_rollback(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mcp_native_projection_propagate_dispatch(op, a, b, c, d, e, f, g);
