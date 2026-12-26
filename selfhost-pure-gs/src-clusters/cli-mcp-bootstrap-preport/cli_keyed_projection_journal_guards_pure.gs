fn keyed_change_counts_guard(keys_len: int, added_len: int, placements_len: int) -> int =
  (added_len <= keys_len && added_len <= placements_len)
    ? ((placements_len - added_len) * 10000 + (keys_len - added_len))
    : -1;

fn placement_kind_guard(in_keep: int, in_old: int) -> int =
  in_keep == 1 ? 0 : (in_old == 1 ? 1 : 2);

fn bound_args_guard(is_obj: int, is_arr: int, overrides_bound: int) -> int =
  (is_obj == 1 && is_arr == 0 && overrides_bound == 0) ? 1 : 0;

fn demand_target_guard(is_items_slot: int, is_remote: int) -> int =
  (is_items_slot == 1 && is_remote == 1) ? 0 : 1;

fn ensure_dir_step_guard(child_eq_created: int, parent_eq_child: int) -> int =
  child_eq_created == 1 ? 2 : (parent_eq_child == 1 ? 0 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27702
  : op == 1 ? keyed_change_counts_guard(a, b, c)
  : op == 2 ? placement_kind_guard(a, b)
  : op == 3 ? bound_args_guard(a, b, c)
  : op == 4 ? demand_target_guard(a, b)
  : op == 5 ? ensure_dir_step_guard(a, b)
  : -1;
