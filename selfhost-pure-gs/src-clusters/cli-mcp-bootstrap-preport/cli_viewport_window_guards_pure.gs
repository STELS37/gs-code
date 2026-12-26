// Pure-GS extraction: src/cli.mjs:17026-17125 (remote window request & viewport segment guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn window_extra(range_start: int, range_end: int) -> int =
  (range_end > range_start && (range_end - range_start) > 4) ? (range_end - range_start) : 4;

fn window_start(range_start: int, range_end: int) -> int =
  range_start > window_extra(range_start, range_end) ? range_start - window_extra(range_start, range_end) : 0;

fn window_count(range_start: int, range_end: int) -> int =
  ((range_end + window_extra(range_start, range_end)) > window_start(range_start, range_end))
    ? ((range_end + window_extra(range_start, range_end)) - window_start(range_start, range_end))
    : 1;

fn request_remote_eligible(busy: int, has_pending: int, remote_failed: int, has_contract: int, has_replica: int) -> int =
  (busy == 0 && has_pending == 0 && remote_failed == 0 && has_contract != 0 && has_replica != 0) ? 1 : 0;

fn viewport_extent(client_height: int, spec_viewport: int) -> int =
  (client_height > 0 ? client_height : spec_viewport) > 0
    ? (client_height > 0 ? client_height : spec_viewport)
    : 1;

fn segment_capacity(extent: int) -> int =
  (extent * 4) > 1048576 ? (extent * 4) : 1048576;

fn should_requeue_viewport(next_start: int, cur_start: int, next_end: int, cur_end: int) -> int =
  (next_start != cur_start || next_end != cur_end) ? 1 : 0;

fn available_range_nonempty(r_start: int, r_end: int, a_start: int, a_end: int) -> int =
  (r_start > a_start ? r_start : a_start) < (r_end < a_end ? r_end : a_end) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? window_extra(a, b) :
  op == 1 ? window_start(a, b) :
  op == 2 ? window_count(a, b) :
  op == 3 ? request_remote_eligible(a, b, c, d, e) :
  op == 4 ? viewport_extent(a, b) :
  op == 5 ? segment_capacity(a) :
  op == 6 ? should_requeue_viewport(a, b, c, d) :
  op == 7 ? available_range_nonempty(a, b, c, d) :
  99;
