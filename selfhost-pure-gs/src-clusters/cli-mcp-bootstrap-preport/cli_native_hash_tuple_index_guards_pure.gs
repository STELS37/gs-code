fn hash_tuple_width_ok(is_nat: int, width: int) -> int =
  (is_nat == 1 && width >= 1 && width <= 16) ? 1 : 0;

fn hash_tuple_page(ordinal: int) -> int =
  ordinal / 4096;

fn hash_tuple_offset(ordinal: int, width: int) -> int =
  (ordinal % 4096) * width;

fn hash_tuple_needs_grow(offset: int, width: int, cells_len: int, is_wide: int, is_i32: int) -> int =
  ((offset + width) > cells_len || (is_wide == 1 && is_i32 == 1)) ? 1 : 0;

fn max2(x: int, y: int) -> int = x > y ? x : y;
fn min2(x: int, y: int) -> int = x < y ? x : y;

fn hash_tuple_next_len(cells_len: int, offset: int, width: int) -> int =
  min2(4096 * width, max2(offset + width, (offset + width) > cells_len ? cells_len * 2 : cells_len));

fn hash_tuple_attach_ok(has_shared: int, dir_size: int, reader_width: int, width: int, has_find_fn: int) -> int =
  (has_shared == 0 && dir_size == 0 && reader_width == width && has_find_fn == 1) ? 1 : 0;

fn hash_tuple_cell_bytes(prefix_cell_bytes: int, tail_has_wide: int) -> int =
  (prefix_cell_bytes == 4 && tail_has_wide == 1) ? 8 : prefix_cell_bytes;

fn hash_tuple_merge_step(has_a: int, has_b: int, cmp_code: int) -> int =
  (has_a == 0 && has_b == 0) ? 0 :
  (has_a == 1 && (has_b == 0 || cmp_code == 0)) ? 1 :
  (has_a == 1 && has_b == 1 && cmp_code == 1) ? 3 : 2;

fn cli_native_hash_tuple_index_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? hash_tuple_width_ok(a, b) :
  op == 2 ? hash_tuple_page(a) :
  op == 3 ? hash_tuple_offset(a, b) :
  op == 4 ? hash_tuple_needs_grow(a, b, c, d, e) :
  op == 5 ? hash_tuple_next_len(a, b, c) :
  op == 6 ? hash_tuple_attach_ok(a, b, c, d, e) :
  op == 7 ? hash_tuple_cell_bytes(a, b) :
  op == 8 ? hash_tuple_merge_step(a, b, c) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  cli_native_hash_tuple_index_dispatch(op, a, b, c, d, e, f, g);
