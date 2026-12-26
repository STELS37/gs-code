fn machine_range_guard(is_arr: int, rlen: int, all_int_str: int, has_domain_obj: int) -> int =
  (is_arr == 1 && rlen == 2 && all_int_str == 1 && has_domain_obj == 1) ? 1 : 0;

fn props_merge_guard(merged_len: int, eq_old: int) -> int =
  (merged_len > 0 && merged_len <= 512 && eq_old == 0) ? 1 : 0;

fn tree_peel_guard(remaining: int, layer_len: int) -> int =
  remaining <= 2 ? 2 : (layer_len == 0 ? 0 : 1);

fn tree_bfs_edge_guard(is_parent: int, parent_has_other: int) -> int =
  is_parent == 1 ? 0 : (parent_has_other == 1 ? 2 : 1);

fn tree_code_len(out_bytes_sum: int, edge_count: int) -> int =
  3 + out_bytes_sum + edge_count;

fn tree_code_size_guard(out_bytes_sum: int, edge_count: int) -> int =
  tree_code_len(out_bytes_sum, edge_count) > 65536
    ? -1
    : (1 + ((tree_code_len(out_bytes_sum, edge_count) + 63) / 64));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27802
  : op == 1 ? machine_range_guard(a, b, c, d)
  : op == 2 ? props_merge_guard(a, b)
  : op == 3 ? tree_peel_guard(a, b)
  : op == 4 ? tree_bfs_edge_guard(a, b)
  : op == 5 ? tree_code_size_guard(a, b)
  : -1;
