fn http_route_status_guard(is_post_route: int, is_origin_ok: int, is_rejected: int, is_known_route: int, is_method_allowed: int) -> int =
  is_post_route == 1
    ? (is_origin_ok == 0 ? 403 : (is_rejected == 1 ? 422 : 200))
    : (is_known_route == 1 ? (is_method_allowed == 0 ? 405 : 200) : 404);

fn http_error_action_guard(status: int, headers_sent: int, destroyed: int) -> int =
  (status == 500 ? 100 : 0)
  + (status == 413 ? 10 : 0)
  + ((headers_sent == 0 && destroyed == 0) ? 1 : 0);

fn replica_wire_kind_guard(is_undef: int, is_int: int, is_prim: int, is_cached: int, is_elem: int, is_fields: int, is_choice: int) -> int =
  is_undef == 1 ? 0
  : is_int == 1 ? 1
  : is_prim == 1 ? 2
  : is_cached == 1 ? 3
  : is_elem == 1 ? 4
  : is_fields == 1 ? 5
  : is_choice == 1 ? 6
  : 99;

fn replica_values_guard(is_obj: int, is_full: int, keys_len: int, expected_size: int, missing_key: int, unknown_key: int) -> int =
  (is_obj == 0 || unknown_key == 1 || (is_full == 1 && (keys_len != expected_size || missing_key == 1)))
    ? 0 : 1;

fn replica_identity_guard(is_obj: int, contract_ok: int, model_ok: int, rev_safe: int, rev_val: int, fp_ok: int) -> int =
  (is_obj == 1 && contract_ok == 1 && model_ok == 1 && rev_safe == 1 && rev_val >= 0 && fp_ok == 1)
    ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27102
  : op == 1 ? http_route_status_guard(a, b, c, d, e)
  : op == 2 ? http_error_action_guard(a, b, c)
  : op == 3 ? replica_wire_kind_guard(a, b, c, d, e, f, g)
  : op == 4 ? replica_values_guard(a, b, c, d, e, f)
  : op == 5 ? replica_identity_guard(a, b, c, d, e, f)
  : -1;
