fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn combine_op_class(op_id: int) -> int =
  (op_id == 1) ? 1 :
  (op_id == 2) ? 2 :
  (op_id == 3) ? 3 :
  (op_id == 4) ? 4 :
  (op_id == 5) ? 5 :
  (op_id == 6) ? 6 : 0;

fn scale_bitlen_ok(bitlen: int) -> int =
  (bitlen >= 0 && bitlen <= 4096) ? 1 : 0;

fn scaled_expr_valid(all_root: int, has_sum: int, has_exact: int, has_added: int) -> int =
  (is_bool(all_root) == 0 || is_bool(has_sum) == 0 || is_bool(has_exact) == 0 || is_bool(has_added) == 0) ? 0 :
  (all_root == 1 && has_sum == 1 && has_exact == 1 && has_added == 1) ? 1 : 0;

fn scaled_state_init_ok(has_count: int, init_len: int, width: int, args_ok: int) -> int =
  (is_bool(has_count) == 0 || init_len < 0 || width < 0 || is_bool(args_ok) == 0) ? 0 :
  (has_count == 1 && init_len == width && width > 0 && args_ok == 1) ? 1 : 0;

fn select_state_kind(both_present: int, both_items: int, len_eq: int, all_ok: int) -> int =
  (is_bool(both_present) == 0 || is_bool(both_items) == 0 || is_bool(len_eq) == 0 || is_bool(all_ok) == 0) ? 0 :
  (both_present == 0) ? 0 :
  (both_items == 1 && len_eq == 1) ? ((all_ok == 1) ? 1 : 0) : 2;

fn scaled_row_dynamic_kind(has_obs: int, col: int, width: int) -> int =
  (is_bool(has_obs) == 0 || col < 0 || width < 0) ? 0 :
  (has_obs == 1) ? 1 :
  (col < width) ? 2 :
  (col == width) ? 3 : 4;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25901) ? (
    (op == 0) ? combine_op_class(a1) :
    (op == 1) ? scale_bitlen_ok(a1) :
    (op == 2) ? scaled_expr_valid(a1, a2, a3, a4) :
    (op == 3) ? scaled_state_init_ok(a1, a2, a3, a4) :
    (op == 4) ? select_state_kind(a1, a2, a3, a4) :
    (op == 5) ? scaled_row_dynamic_kind(a1, a2, a3) : 0
  ) : 0;
