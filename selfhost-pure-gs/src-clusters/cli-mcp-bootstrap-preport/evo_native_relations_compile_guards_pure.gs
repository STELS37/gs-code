fn field_decl_guard(name_valid: int, is_scalar: int, is_param_ints: int, is_rows: int, is_dup: int) -> int =
  (name_valid == 1 && (is_scalar == 1 || is_param_ints == 1 || is_rows == 1) && is_dup == 0) ? 1 : 0;

fn row_key_guard(fields_len: int, has_key: int, is_arr: int, key_len: int, has_dup_key: int, all_in_fields: int) -> int =
  fields_len == 0 ? 0
  : has_key == 0 ? 1
  : ((is_arr == 1 && key_len > 0 && has_dup_key == 0 && all_in_fields == 1) ? 1 : 0);

fn compile_input_guard(schema_ok: int, is_rel_arr: int, is_view_arr: int, rel_len: int) -> int =
  (schema_ok == 1 && is_rel_arr == 1 && is_view_arr == 1 && rel_len > 0) ? 1 : 0;

fn view_resolve_guard(in_nodes: int, has_view: int, is_visiting: int, kind_code: int) -> int =
  in_nodes == 1 ? 10
  : has_view == 0 ? 0
  : is_visiting == 1 ? 2
  : ((kind_code >= 1 && kind_code <= 3) ? 1 : 3);

fn agg_op_guard(op_code: int, is_arr: int, agg_len: int) -> int =
  (is_arr == 1 && agg_len > 0 && op_code >= 1 && op_code <= 4) ? (op_code == 1 ? 10 : 20) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27201
  : op == 1 ? field_decl_guard(a, b, c, d, e)
  : op == 2 ? row_key_guard(a, b, c, d, e, f)
  : op == 3 ? compile_input_guard(a, b, c, d)
  : op == 4 ? view_resolve_guard(a, b, c, d)
  : op == 5 ? agg_op_guard(a, b, c)
  : -1;
