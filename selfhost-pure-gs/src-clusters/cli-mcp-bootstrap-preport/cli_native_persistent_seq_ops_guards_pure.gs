fn is_native_pers_seq(is_storage: int, is_typed: int) -> int =
  (is_storage == 1 && is_typed == 0) ? 1 : 0;

fn same_root_ok(a_stor: int, b_stor: int, a_typed: int, b_typed: int, root_eq: int) -> int =
  (a_stor == 1 && b_stor == 1 && a_typed == b_typed && root_eq == 1) ? 1 : 0;

fn build_uses_persistent(len: int, threshold: int) -> int =
  len >= threshold ? 1 : 0;

fn seq_at_in_bounds(index: int, size: int) -> int =
  index < size ? 1 : 0;

fn cursor_cache_hit(has_leaf: int, index: int, start: int, end: int) -> int =
  (has_leaf == 1 && index >= start && index < end) ? 1 : 0;

fn avl_step_left(offset: int, left_len: int) -> int =
  offset < left_len ? 1 : 0;

fn set_storage_mode(index: int, size: int, is_pers: int, same_val: int) -> int =
  index >= size ? 0 : (is_pers == 0 ? (same_val == 1 ? 0 : 1) : 2);

fn set_int_type_ok(typed: int, is_bigint: int) -> int =
  (typed == 1 || is_bigint == 1) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? 31302 :
  op == 1 ? is_native_pers_seq(a, b) :
  op == 2 ? same_root_ok(a, b, c, d, e) :
  op == 3 ? build_uses_persistent(a, b) :
  op == 4 ? seq_at_in_bounds(a, b) :
  op == 5 ? cursor_cache_hit(a, b, c, d) :
  op == 6 ? avl_step_left(a, b) :
  op == 7 ? set_storage_mode(a, b, c, d) :
  op == 8 ? set_int_type_ok(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e);
