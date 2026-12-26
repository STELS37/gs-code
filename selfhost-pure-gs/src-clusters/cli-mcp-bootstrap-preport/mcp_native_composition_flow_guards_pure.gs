fn reader_init_ok(has_plan: int, is_fn_reader: int) -> int =
  (has_plan == 1 && is_fn_reader == 1) ? 1 : 0;

fn reader_lookup_route(is_closed: int, has_cached: int, is_field: int, has_node: int) -> int =
  is_closed == 1 ? 0 :
  has_cached == 1 ? 1 :
  is_field == 1 ? 2 :
  has_node == 1 ? 3 : 0;

fn is_composition_schema(schema_ver: int) -> int =
  (schema_ver == 1 || schema_ver == 2 || schema_ver == 3) ? 1 : 0;

fn shape_valid(is_obj: int, missing_required: int, unknown_key: int) -> int =
  (is_obj == 1 && missing_required == 0 && unknown_key == 0) ? 1 : 0;

fn conjunction_next_len(cur_len: int) -> int =
  (cur_len + 1) / 2;

fn flow_bind_route(is_lit_or_var: int, has_prior: int) -> int =
  is_lit_or_var == 1 ? 1 : (has_prior == 1 ? 2 : 3);

fn flow_read_route(starts_before: int, starts_local: int) -> int =
  starts_before == 1 ? 1 : (starts_local == 1 ? 2 : 3);

fn cmp_order_code(is_lt: int, is_gt: int) -> int =
  is_lt == 1 ? 0 : (is_gt == 1 ? 2 : 1);

fn mcp_native_composition_flow_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? reader_init_ok(a, b) :
  op == 2 ? reader_lookup_route(a, b, c, d) :
  op == 3 ? is_composition_schema(a) :
  op == 4 ? shape_valid(a, b, c) :
  op == 5 ? conjunction_next_len(a) :
  op == 6 ? flow_bind_route(a, b) :
  op == 7 ? flow_read_route(a, b) :
  op == 8 ? cmp_order_code(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mcp_native_composition_flow_dispatch(op, a, b, c, d, e, f, g);
