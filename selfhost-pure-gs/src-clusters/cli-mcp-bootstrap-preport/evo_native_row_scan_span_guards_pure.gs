fn batch_size_valid(batch_size: int, capacity: int) -> int =
  (batch_size >= 1 && batch_size <= capacity) ? 1 : 0;

fn borrow_active_ok(active: int, matches: int) -> int =
  (active == 1 && matches == 1) ? 1 : 0;

fn fold_coord_valid(row: int, count: int, col: int, num_cols: int) -> int =
  (row < count && col < num_cols) ? 1 : 0;

fn copy_workspace_ok(stride: int, count: int, base: int, num_cols: int, target_len: int) -> int =
  (stride >= count && (base + stride * num_cols) <= target_len) ? 1 : 0;

fn int_fast_i32_path(is_i32: int, has_spill: int, max_ge_2p31: int) -> int =
  (is_i32 == 1 && has_spill == 0 && max_ge_2p31 == 1) ? 1 : 0;

fn accept_take(count: int, batch_size: int, length: int) -> int =
  length >= batch_size ? 0 : ((batch_size - length) < count ? (batch_size - length) : count);

fn span_can_coalesce(spans: int, same_page: int, prev_end_eq_slot: int) -> int =
  (spans > 0 && same_page == 1 && prev_end_eq_slot == 1) ? 1 : 0;

fn page_desc_bytes(byte_len: int, words: int) -> int =
  byte_len < 4 * (words + 1) ? 0 : (byte_len - 4 * (words + 1));

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? 31501 :
  op == 1 ? batch_size_valid(a, b) :
  op == 2 ? borrow_active_ok(a, b) :
  op == 3 ? fold_coord_valid(a, b, c, d) :
  op == 4 ? copy_workspace_ok(a, b, c, d, e) :
  op == 5 ? int_fast_i32_path(a, b, c) :
  op == 6 ? accept_take(a, b, c) :
  op == 7 ? span_can_coalesce(a, b, c) :
  op == 8 ? page_desc_bytes(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e);
