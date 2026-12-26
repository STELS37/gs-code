fn min2(a: int, b: int) -> int = a < b ? a : b;

fn page_flush_due(within: int, rows: int, count: int) -> int =
  within == 128 ? 1 : (rows == count ? 1 : 0);

fn dir_finish_ok(rows: int, count: int, content_objs: int) -> int =
  rows == count ? (content_objs == count ? 1 : 0) : 0;

fn auth_entry_bytes(width: int, cell_bytes: int) -> int =
  36 + width * cell_bytes;

fn auth_total_bytes(content_bytes: int, count: int) -> int =
  content_bytes + ((count + 127) / 128) * 96;

fn tuple_dims_ok(width: int, cell_bytes: int, meta_bytes: int) -> int =
  width >= 1 ? (width <= 16 ? ((cell_bytes == 4 ? 1 : (cell_bytes == 8 ? 1 : 0)) == 1 ? (meta_bytes >= 1 ? 1 : 0) : 0) : 0) : 0;

fn section_bounds_ok(section_off: int, bytes_len: int, file_bytes: int) -> int =
  (section_off + bytes_len) <= file_bytes ? 1 : 0;

fn page_load_rows(page: int, count: int) -> int =
  page * 128 >= count ? 0 : min2(128, count - page * 128);

fn cache_evict_needed(cache_size: int) -> int =
  cache_size == 16 ? 1 : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? page_flush_due(a1, a2, a3) :
  (op == 2 ? dir_finish_ok(a1, a2, a3) :
  (op == 3 ? auth_entry_bytes(a1, a2) :
  (op == 4 ? auth_total_bytes(a1, a2) :
  (op == 5 ? tuple_dims_ok(a1, a2, a3) :
  (op == 6 ? section_bounds_ok(a1, a2, a3) :
  (op == 7 ? page_load_rows(a1, a2) :
  (op == 8 ? cache_evict_needed(a1) : (0 - 1))))))));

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
