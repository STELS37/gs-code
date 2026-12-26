// Pure-GS extraction: src/cli.mjs:17826-17925 (createNativeViewportIndex tail, planNativeScrollSegment, createNativeDemandProjection, createNativeLocalAppSession guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn clear_measurements_ok(heights_size: int) -> int =
  heights_size > 0 ? 1 : 0;

fn scroll_segment_valid(ints_ok: int, extent: int, capacity: int, top_finite: int, origin_int: int) -> int =
  (ints_ok != 0 && extent > 0 && capacity >= extent && top_finite != 0 && origin_int != 0) ? 1 : 0;

fn scroll_rebase_needed(local: int, slack: int, origin: int, max_origin: int, margin: int) -> int =
  (local < 0 || local > slack || (origin > 0 && local < margin) || (origin < max_origin && local > (slack - margin))) ? 1 : 0;

fn demand_range_ok(start_int: int, end_int: int, start: int, end: int, count: int) -> int =
  (start_int != 0 && end_int != 0 && start <= end && end <= count) ? 1 : 0;

fn session_sparse_ok(pres_demand_true: int, has_demand_fn: int) -> int =
  (pres_demand_true != 0 && has_demand_fn != 0) ? 1 : 0;

fn session_read_route(path_is_array: int, sparse: int, is_item_prefix: int, has_type: int, field_in_plan: int) -> int =
  path_is_array == 0 ? 0 :
  ((sparse == 0 || is_item_prefix != 0 || has_type == 0 || field_in_plan != 0) ? 1 : 2);

fn session_reply_match(rev_eq: int, hash_eq: int, contract_eq: int, ranges_len: int, binding_eq: int) -> int =
  (rev_eq != 0 && hash_eq != 0 && contract_eq != 0 && ranges_len == 1 && binding_eq != 0) ? 1 : 0;

fn session_seq_index_ok(at_safe_int: int, at: int, length: int) -> int =
  (at_safe_int != 0 && at >= 0 && at < length) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? clear_measurements_ok(a) :
  op == 1 ? scroll_segment_valid(a, b, c, d, e) :
  op == 2 ? scroll_rebase_needed(a, b, c, d, e) :
  op == 3 ? demand_range_ok(a, b, c, d, e) :
  op == 4 ? session_sparse_ok(a, b) :
  op == 5 ? session_read_route(a, b, c, d, e) :
  op == 6 ? session_reply_match(a, b, c, d, e) :
  op == 7 ? session_seq_index_ok(a, b, c) : 0;
