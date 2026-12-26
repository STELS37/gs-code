fn add_name_valid(rev: int, rows_len: int, is_str: int, non_empty: int) -> int =
  (rev < rows_len && is_str == 1 && non_empty == 1) ? 1 : 0;

fn encode_row_meta_valid(row_rev: int, rev: int, is_root_hash: int, is_sem_hash: int, is_obj_nat: int, obj_start: int, count: int) -> int =
  (row_rev == rev && is_root_hash == 1 && is_sem_hash == 1 && is_obj_nat == 1 && obj_start == count) ? 1 : 0;

fn encode_location_count_ok(count: int, locations_size: int) -> int =
  count == locations_size ? 1 : 0;

fn restore_snapshot_precheck(is_rev_nat: int, has_shared: int, is_buf: int, raw_len: int) -> int =
  (is_rev_nat == 1 && (has_shared == 1 || (is_buf == 1 && raw_len >= 8))) ? 1 : 0;

fn restore_meta_len_ok(meta_size: int, raw_len: int) -> int =
  (raw_len >= 8 && meta_size <= (raw_len - 8)) ? 1 : 0;

fn restore_snapshot_dims_ok(is_arr: int, meta_len: int, rev: int, total: int, start: int) -> int =
  (is_arr == 1 && meta_len == (rev + 1) && total >= start && ((total - start) % 32) == 0) ? 1 : 0;

fn restore_row_len_ok(is_arr: int, row_len: int) -> int =
  (is_arr == 1 && row_len >= 3 && row_len <= 6) ? 1 : 0;

fn restore_row_anchor_ok(row_len: int, anchor: int, row_idx: int) -> int =
  row_len == 6 ? ((anchor == 1 && row_idx > 0) ? 1 : 0) : 1;

fn cli_native_program_index_codec_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? add_name_valid(a, b, c, d) :
  op == 2 ? encode_row_meta_valid(a, b, c, d, e, f, g) :
  op == 3 ? encode_location_count_ok(a, b) :
  op == 4 ? restore_snapshot_precheck(a, b, c, d) :
  op == 5 ? restore_meta_len_ok(a, b) :
  op == 6 ? restore_snapshot_dims_ok(a, b, c, d, e) :
  op == 7 ? restore_row_len_ok(a, b) :
  op == 8 ? restore_row_anchor_ok(a, b, c) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  cli_native_program_index_codec_dispatch(op, a, b, c, d, e, f, g);
