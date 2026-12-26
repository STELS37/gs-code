fn canonical_graph_size_ok(vertices_len: int) -> int =
  vertices_len > 1024 ? 0 : 1;

fn canonical_component_is_tree(edges: int, comp_len: int) -> int =
  (comp_len >= 1 && edges == 2 * (comp_len - 1)) ? 1 : 0;

fn canonical_native_core_ok(comp_len: int, rows_len: int, inputs_len: int) -> int =
  (comp_len == 1 && rows_len == inputs_len) ? 1 : 0;

fn canonical_embedding_header_ok(key_eq: int, rows_arr: int, cols_arr: int, rows_len_eq: int, cols_len_eq: int) -> int =
  (key_eq != 0 && rows_arr != 0 && cols_arr != 0 && rows_len_eq != 0 && cols_len_eq != 0) ? 1 : 0;

fn canonical_embedding_id_ok(is_safe_int: int, non_neg: int, not_seen: int) -> int =
  (is_safe_int != 0 && non_neg != 0 && not_seen != 0) ? 1 : 0;

fn memo_slot(ns_hi: int, key_hi: int, key_lo: int) -> int =
  (ns_hi ^ key_hi ^ key_lo) & 31;

fn memo_group(ns_hi: int, key_hi: int, key_lo: int) -> int =
  (ns_hi ^ key_hi ^ key_lo) & 7;

fn memo_capacity_ok(max_entries: int, max_bytes: int, max_value_bytes: int) -> int =
  (max_entries >= 32 && (max_entries % 32) == 0 &&
   max_bytes >= 32 && (max_bytes % 32) == 0 &&
   max_value_bytes >= 1 && max_value_bytes <= max_bytes / 32) ? 1 : 0;

fn memo_file_limit(byte_limit: int, entry_limit: int) -> int =
  2 * byte_limit + entry_limit * 224 + 256;

fn memo_shard_estimate(has_shard: int, shard_bytes: int, rows_size: int) -> int =
  has_shard != 0 ? (256 + 2 * shard_bytes + 384 * rows_size) : 0;

fn memo_private_regular_ok(is_file: int, has_getuid: int, uid_eq: int, mode_mask_zero: int) -> int =
  (is_file != 0 && (has_getuid == 0 || (uid_eq != 0 && mode_mask_zero != 0))) ? 1 : 0;

fn memo_equal_stamp(has_a: int, has_b: int, ino_eq: int, dev_eq: int, size_eq: int, ctime_eq: int, mtime_eq: int) -> int =
  (has_a != 0 && has_b != 0 && ino_eq != 0 && dev_eq != 0 && size_eq != 0 && ctime_eq != 0 && mtime_eq != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28002 :
  (op == 2 ? canonical_graph_size_ok(a) :
  (op == 3 ? canonical_component_is_tree(a, b) :
  (op == 4 ? canonical_native_core_ok(a, b, c) :
  (op == 5 ? canonical_embedding_header_ok(a, b, c, d, e) :
  (op == 6 ? canonical_embedding_id_ok(a, b, c) :
  (op == 7 ? memo_slot(a, b, c) :
  (op == 8 ? memo_group(a, b, c) :
  (op == 9 ? memo_capacity_ok(a, b, c) :
  (op == 10 ? memo_file_limit(a, b) :
  (op == 11 ? memo_shard_estimate(a, b, c) :
  (op == 12 ? memo_private_regular_ok(a, b, c, d) :
  (op == 13 ? memo_equal_stamp(a, b, c, d, e, f, g) : 0))))))))))));
