fn prepared_pop_ok(live: int, mask_pop: int) -> int =
  (live == 0 || mask_pop == live) ? 1 : 0;

fn compact_eligible(compact: int, pages_size: int) -> int =
  (compact != 0 && pages_size >= 8) ? 1 : 0;

fn compact_needed(page_count: int, row_count: int, capacity: int) -> int =
  (page_count >= 8 && capacity > 0 && row_count * 2 < page_count * capacity && (page_count - ((row_count + capacity - 1) / capacity)) >= 4) ? 1 : 0;

fn header_finalize_needed(live: int, mask_writable: int, desc_dirty: int) -> int =
  (live != 0 && (mask_writable != 0 || desc_dirty != 0)) ? 1 : 0;

fn extent_retire_action(has_prev: int, live: int) -> int =
  (has_prev == 0 && live != 0) ? 0 : (live == 0 ? 1 : 2);

fn next_page_after_publish(pages_size: int, next_page: int) -> int =
  pages_size != 0 ? next_page : 0;

fn dir_patch_action(has_addr: int) -> int =
  has_addr != 0 ? 1 : 0;

fn object_entry_dup_ok(already_has: int) -> int =
  already_has == 0 ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int) -> int =
  op == 0 ? 31301 :
  op == 1 ? prepared_pop_ok(a, b) :
  op == 2 ? compact_eligible(a, b) :
  op == 3 ? compact_needed(a, b, c) :
  op == 4 ? header_finalize_needed(a, b, c) :
  op == 5 ? extent_retire_action(a, b) :
  op == 6 ? next_page_after_publish(a, b) :
  op == 7 ? dir_patch_action(a) :
  op == 8 ? object_entry_dup_ok(a) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c);
