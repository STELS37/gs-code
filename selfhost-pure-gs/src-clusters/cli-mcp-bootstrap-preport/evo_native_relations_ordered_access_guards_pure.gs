fn ordered_edit_result_guard(edits_len: int, next_len: int) -> int =
  edits_len == 0 ? 0
  : next_len == 0 ? 1
  : next_len == 1 ? 2
  : 3;

fn bucket_add_remove_guard(is_add: int, old_kind: int, eq_match: int, old_size: int) -> int =
  is_add == 1
    ? (old_kind == 0 ? 1 : (old_kind == 1 ? (eq_match == 1 ? 0 : 2) : 3))
    : (old_kind == 1 ? (eq_match == 1 ? 4 : 0)
      : (old_kind == 2 ? (old_size <= 1 ? 4 : (old_size == 2 ? 5 : 6)) : 0));

fn access_primary_guard(has_grams: int, cols_len: int, key_len: int, all_match: int) -> int =
  (has_grams == 0 && cols_len == key_len && all_match == 1) ? 1 : 0;

fn endpoint_group_guard(group_ok: int, src_is_base: int, src_key_len: int, key_is_int: int, aggs_ok: int) -> int =
  (group_ok == 1 && src_is_base == 1 && src_key_len == 1 && key_is_int == 1 && aggs_ok == 1) ? 1 : 0;

fn prepare_ordered_access_guard(is_primary: int, has_grams: int, base_int_key: int, is_candidate: int, is_ordered: int, has_index: int) -> int =
  (is_primary == 1 || has_grams == 1 || base_int_key == 0) ? 0
  : is_candidate == 1 ? ((is_ordered == 1 && has_index == 1) ? 1 : 0)
  : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27801
  : op == 1 ? ordered_edit_result_guard(a, b)
  : op == 2 ? bucket_add_remove_guard(a, b, c, d)
  : op == 3 ? access_primary_guard(a, b, c, d)
  : op == 4 ? endpoint_group_guard(a, b, c, d, e)
  : op == 5 ? prepare_ordered_access_guard(a, b, c, d, e, f)
  : -1;
