fn stream_tuple_dims_ok(count: int, width: int, cell_bytes: int) -> int =
  count <= 4294967295 ?
    ((width == 2 ? 1 : (width == 3 ? 1 : 0)) == 1 ?
      ((cell_bytes == 4 ? 1 : (cell_bytes == 8 ? 1 : 0)) == 1 ? 1 : 0) : 0) : 0;

fn stream_block_len(entry_bytes: int) -> int =
  entry_bytes == 0 ? 0 : (65536 / entry_bytes) * entry_bytes;

fn stream_row_ok(rows_lt_count: int, hash_ok: int, prev_ok: int, ord_ok: int, tuple_len_ok: int) -> int =
  rows_lt_count == 1 ? (hash_ok == 1 ? (prev_ok == 1 ? (ord_ok == 1 ? (tuple_len_ok == 1 ? 1 : 0) : 0) : 0) : 0) : 0;

fn stream_json_delta(coord_digits_sum: int, rows_gt_0: int) -> int =
  68 + coord_digits_sum + (rows_gt_0 == 1 ? 1 : 0);

fn stream_coord_ok(n_val: int, cell_bytes: int) -> int =
  cell_bytes == 4 ? (n_val <= 2147483647 ? 1 : 0) : 1;

fn sel_group_valid(count: int, group_size: int, first: int, last: int, records: int) -> int =
  count > 0 ? (count == group_size ? (first >= 1 ? (last <= records ? 1 : 0) : 0) : 0) : 0;

fn sel_layout_kind(first: int, last: int, count: int) -> int =
  last >= first ? (last - first + 1 == count ? 1 : (count == 2 ? 2 : 3)) : 3;

fn sel_external_offset_next(kind: int, cur_offset: int, count: int) -> int =
  kind == 3 ? cur_offset + count : cur_offset;

fn stream_key_row_ok(rows: int, count: int, ordinal: int, hash_ok: int, key_strict_inc: int) -> int =
  rows < count ? (ordinal < count ? (hash_ok == 1 ? (key_strict_inc == 1 ? 1 : 0) : 0) : 0) : 0;

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? stream_tuple_dims_ok(a, b, c) :
  op == 1 ? stream_block_len(a) :
  op == 2 ? stream_row_ok(a, b, c, d, e) :
  op == 3 ? stream_json_delta(a, b) :
  op == 4 ? stream_coord_ok(a, b) :
  op == 5 ? sel_group_valid(a, b, c, d, e) :
  op == 6 ? sel_layout_kind(a, b, c) :
  op == 7 ? sel_external_offset_next(a, b, c) :
  op == 8 ? stream_key_row_ok(a, b, c, d, e) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e);
