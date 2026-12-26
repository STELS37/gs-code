// Pure-GS W293 guard module: cli_state_page_snapshot_reader_guards_pure
// Source: src/cli.mjs:24126-24225 (snapshot identity, LRU cache eviction, range bounds, locator binary search)

fn tag_id() -> int = 29302;

fn snapshot_identity_ok(match_mask: int) -> int =
  match_mask == 127 ? 1 : 0;

fn cache_can_insert(cache_pages: int, entry_bytes: int, cache_bytes: int) -> int =
  (cache_pages > 0 && entry_bytes <= cache_bytes) ? 1 : 0;

fn cache_needs_evict(cache_size: int, cache_pages: int, retained_bytes: int, entry_bytes: int, cache_bytes: int) -> int =
  (cache_size > 0 && (cache_size >= cache_pages || retained_bytes + entry_bytes > cache_bytes)) ? 1 : 0;

fn page_entry_cost(raw_len: int, val_len: int) -> int =
  raw_len * 4 + val_len * 32;

fn range_bounds_ok(start_ok: int, count_ok: int, start: int, count: int, field_len: int) -> int =
  (start_ok > 0 && count_ok > 0 && start <= field_len && count <= field_len - start) ? 1 : 0;

fn locator_page_status(asc: int, target: int, first: int, last: int) -> int =
  (asc > 0 ? target < first : target > first) ? 0 :
  target == first ? 1 :
  target == last ? 2 : 3;

fn locator_step_right(asc: int, end_val: int, target: int) -> int =
  (asc > 0 ? end_val < target : end_val > target) ? 1 : 0;

fn seq_metadata_action(has_order: int, has_first: int) -> int =
  has_order == 0 ? 0 :
  has_first > 0 ? 2 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? snapshot_identity_ok(a) :
  op == 3 ? cache_can_insert(a, b, c) :
  op == 4 ? cache_needs_evict(a, b, c, d, e) :
  op == 5 ? page_entry_cost(a, b) :
  op == 6 ? range_bounds_ok(a, b, c, d, e) :
  op == 7 ? locator_page_status(a, b, c, d) :
  op == 8 ? locator_step_right(a, b, c) :
  op == 9 ? seq_metadata_action(a, b) :
  0;
