fn extremum_slot_guard(is_min_or_max: int, has_slot: int, existing_slot: int, next_len: int) -> int =
  is_min_or_max == 0 ? -1
  : (has_slot == 1 ? existing_slot : next_len);

fn join_key_pair_guard(on_is_arr: int, on_len: int, type_match: int, is_scalar: int) -> int =
  (on_is_arr == 1 && on_len > 0 && type_match == 1 && is_scalar == 1) ? 1 : 0;

fn constraint_kind_guard(kind_code: int, has_rel: int, src_is_base: int, tgt_is_base: int, complete_key: int, type_ok: int) -> int =
  kind_code == 1
    ? (has_rel == 1 ? 1 : 0)
    : (kind_code == 2
      ? ((src_is_base == 1 && tgt_is_base == 1 && complete_key == 1 && type_ok == 1) ? 2 : 0)
      : 0);

fn constraint_dedup_guard(is_dup: int, count: int) -> int =
  is_dup == 1 ? 0 : (count > 0 ? 2 : 1);

fn operation_compile_guard(in_ops: int, has_src: int, is_compiling: int, steps_is_arr: int, steps_len: int, ends_return: int) -> int =
  in_ops == 1 ? 10
  : has_src == 0 ? 0
  : is_compiling == 1 ? 2
  : ((steps_is_arr == 1 && steps_len > 0 && ends_return == 1) ? 1 : 3);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27301
  : op == 1 ? extremum_slot_guard(a, b, c, d)
  : op == 2 ? join_key_pair_guard(a, b, c, d)
  : op == 3 ? constraint_kind_guard(a, b, c, d, e, f)
  : op == 4 ? constraint_dedup_guard(a, b)
  : op == 5 ? operation_compile_guard(a, b, c, d, e, f)
  : -1;
