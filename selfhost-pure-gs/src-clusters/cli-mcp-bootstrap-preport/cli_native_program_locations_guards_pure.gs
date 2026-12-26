fn loc_grow_needed(size: int, table_len: int) -> int =
  ((size + 1) * 4 > table_len * 3) ? 1 : 0;

fn loc_new_page_needed(ordinal: int) -> int =
  (ordinal % 4096) == 0 ? 1 : 0;

fn loc_page_grow_bytes(page_len: int) -> int =
  (page_len * 2) <= 131072 ? (page_len * 2) : 131072;

fn loc_total_size(shared_size: int, size: int) -> int =
  shared_size + size;

fn loc_set_order_ok(ordinal: int, shared_size: int, size: int) -> int =
  ordinal == (shared_size + size) ? 1 : 0;

fn loc_attach_shared_ok(has_shared: int, size: int, shared_size: int) -> int =
  (has_shared == 0 && size == 0 && shared_size == 0) ? 1 : 0;

fn loc_append_shared_ok(has_shared: int, count_ok: int, size: int, shared_size: int, count: int, reader_count: int) -> int =
  (has_shared == 1 && count_ok == 1 && size == 0 && (shared_size + count) <= reader_count) ? 1 : 0;

fn loc_adopt_count_ok(reader_count: int, shared_size: int, size: int) -> int =
  reader_count == (shared_size + size) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32902 :
  op == 1 ? loc_grow_needed(a, b) :
  op == 2 ? loc_new_page_needed(a) :
  op == 3 ? loc_page_grow_bytes(a) :
  op == 4 ? loc_total_size(a, b) :
  op == 5 ? loc_set_order_ok(a, b, c) :
  op == 6 ? loc_attach_shared_ok(a, b, c) :
  op == 7 ? loc_append_shared_ok(a, b, c, d, e, f) :
  op == 8 ? loc_adopt_count_ok(a, b, c) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
