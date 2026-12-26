fn copy_hashes_target_ok(is_buf: int, target_len: int, count: int) -> int =
  is_buf == 1 ? ((target_len % 32) == 0 ? ((target_len / 32) <= count ? 1 : 0) : 0) : 0;

fn copy_hashes_in_bounds(ordinal: int, count: int, target_len: int) -> int =
  ordinal < count ? (ordinal * 32 < target_len ? 1 : 0) : 0;

fn ordered_tuple_offset(ordinal: int, width: int, cell_bytes: int) -> int =
  ordinal * (32 + width * cell_bytes);

fn stats_hot_bytes(hot_size: int, tuples: int, tuple_bytes: int) -> int =
  hot_size * (160 + (tuples == 1 ? (48 + tuple_bytes) : 0));

fn stats_opening_bytes(dir_bytes: int, meta_len: int) -> int =
  dir_bytes + 24 + meta_len;

fn open_shared_dims_ok(meta_len: int, count: int, desc_bytes: int, width: int, cell_bytes: int) -> int =
  (24 + meta_len + count * (36 + width * cell_bytes)) == desc_bytes ? 1 : 0;

fn open_shared_meta_ok(tuples: int, decoded_len: int, expected_meta: int) -> int =
  tuples == 0 ? 1 : (decoded_len == expected_meta ? 1 : 0);

fn open_shared_start(section_off: int, meta_len: int) -> int =
  section_off + 24 + meta_len;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? copy_hashes_target_ok(a1, a2, a3) :
  (op == 2 ? copy_hashes_in_bounds(a1, a2, a3) :
  (op == 3 ? ordered_tuple_offset(a1, a2, a3) :
  (op == 4 ? stats_hot_bytes(a1, a2, a3) :
  (op == 5 ? stats_opening_bytes(a1, a2) :
  (op == 6 ? open_shared_dims_ok(a1, a2, a3, a4, a5) :
  (op == 7 ? open_shared_meta_ok(a1, a2, a3) :
  (op == 8 ? open_shared_start(a1, a2) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
