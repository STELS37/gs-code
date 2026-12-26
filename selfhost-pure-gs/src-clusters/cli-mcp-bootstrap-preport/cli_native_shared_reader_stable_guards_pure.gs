fn min2(a: int, b: int) -> int = a < b ? a : b;

fn mapped_find_admit(closed: int, is_array: int) -> int =
  closed == 0 ? (is_array == 1 ? 1 : 0) : 0;

fn mapped_range_nonempty(lo: int, hi: int) -> int =
  lo < hi ? hi - lo : 0;

fn sorted_chunk_count(count: int, base: int) -> int =
  count > base ? min2(2048, count - base) : 0;

fn sorted_read_bytes(n: int, shared_entry: int) -> int =
  n * shared_entry;

fn ordered_tuple_dest(ordinal: int, tuple_bytes: int) -> int =
  ordinal * (32 + tuple_bytes);

fn assert_stable_ok(fd_ok: int, size_eq: int, mtime_eq: int, dev_eq: int, ino_eq: int) -> int =
  fd_ok == 1 ? (size_eq == 1 ? (mtime_eq == 1 ? (dev_eq == 1 ? (ino_eq == 1 ? 1 : 0) : 0) : 0) : 0) : 0;

fn copy_hashes_valid(fd_ok: int, is_buf: int, target_len: int, count: int) -> int =
  fd_ok == 1 ? (is_buf == 1 ? (target_len % 32 == 0 ? (target_len / 32 <= count ? 1 : 0) : 0) : 0) : 0;

fn copy_hashes_in_bounds(ordinal: int, target_len: int) -> int =
  ordinal * 32 < target_len ? 1 : 0;

fn find_many_cell_route(prior_ok: int, want_tuples: int) -> int =
  prior_ok == 1 ? (want_tuples == 1 ? 2 : 1) : (want_tuples == 1 ? 4 : 3);

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? mapped_find_admit(a, b) :
  op == 1 ? mapped_range_nonempty(a, b) :
  op == 2 ? sorted_chunk_count(a, b) :
  op == 3 ? sorted_read_bytes(a, b) :
  op == 4 ? ordered_tuple_dest(a, b) :
  op == 5 ? assert_stable_ok(a, b, c, d, e) :
  op == 6 ? copy_hashes_valid(a, b, c, d) :
  op == 7 ? copy_hashes_in_bounds(a, b) :
  op == 8 ? find_many_cell_route(a, b) :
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
