fn stream_binding_ok(is_bigint: int, is_bool: int) -> int =
  (is_bigint != 0 || is_bool != 0) ? 1 : 0;

fn stream_collection_ok(is_var: int, is_obj: int, safe_len: int) -> int =
  (is_var != 0 && is_obj != 0 && safe_len != 0) ? 1 : 0;

fn stream_ints_get_route(idx_in_range: int, is_input: int, in_lanes: int) -> int =
  idx_in_range == 0 ? 1 : (is_input != 0 ? 2 : (in_lanes != 0 ? 3 : 4));

fn stream_fold_step_ok(mandatory: int, has_step: int, total: int, req_len: int, param0_eq: int, res_eq: int, p12_int: int) -> int =
  (mandatory != 0 && has_step != 0 && total != 0 && req_len == 0 && param0_eq != 0 && res_eq != 0 && p12_int != 0) ? 1 : 0;

fn stream_slots_ok(slots_len: int) -> int =
  slots_len <= 64 ? 1 : 0;

fn stream_fold_empty(node_len: int) -> int =
  node_len == 0 ? 1 : 0;

fn alg_slot_kind_ok(is_fold: int, is_int_type: int) -> int =
  (is_fold == 0 || is_int_type != 0) ? 1 : 0;

fn alg_seen_ok(seen_size: int) -> int =
  seen_size <= 64 ? 1 : 0;

fn evo_stream_consumer(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? stream_binding_ok(a, b) :
  (op == 1 ? stream_collection_ok(a, b, c) :
  (op == 2 ? stream_ints_get_route(a, b, c) :
  (op == 3 ? stream_fold_step_ok(a, b, c, d, e, f, g) :
  (op == 4 ? stream_slots_ok(a) :
  (op == 5 ? stream_fold_empty(a) :
  (op == 6 ? alg_slot_kind_ok(a, b) :
  alg_seen_ok(a))))))));
