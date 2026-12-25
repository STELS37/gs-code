// Pure-GS viewport window validation, geometry, measure & scroll-segment core
// Extracted from gs-code/src/native-viewport.mjs (9,846 B, 187 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn vp_min2(a: int, b: int) -> int =
  (a <= b) ? a : b;

fn vp_max2(a: int, b: int) -> int =
  (a >= b) ? a : b;

fn vp_clamp(v: int, lo: int, hi: int) -> int =
  vp_max2(lo, vp_min2(hi, v));

fn vp_window_bounds_ok(length: int, start: int, keys_len: int) -> int =
  (length <= 4294967295) ?
    ((start <= length) ?
      ((keys_len <= (length - start)) ? 1 : 0) : 0) : 0;

fn vp_tracked_ok(has_ord: int, ord_val: int, i: int, length: int, has_pos: int, same_key: int) -> int =
  (i >= length) ? 0 :
  ((has_ord != 0) ?
    ((ord_val != i) ? 0 :
      ((has_pos != 0) ? ((same_key != 0) ? 1 : 0) : 1)) :
    ((has_pos != 0) ? ((same_key != 0) ? 1 : 0) : 1));

fn vp_geometry_ok(estimate: int, gap: int, measurements: int) -> int =
  (estimate >= 1) ? ((gap >= 0) ? ((measurements >= 0) ? 1 : 0) : 0) : 0;

fn vp_stride(estimate: int, gap: int) -> int =
  estimate + gap;

fn vp_covers(start: int, end: int, win_start: int, win_keys_len: int) -> int =
  (start == end) ? 1 :
  ((start >= win_start) ? ((end <= (win_start + win_keys_len)) ? 1 : 0) : 0);

fn vp_total_extent(size: int, offset_size: int, gap: int) -> int =
  (size > 0) ? (offset_size - gap) : 0;

fn vp_anchored_offset(offset_i: int, within: int, extent: int) -> int =
  offset_i + vp_clamp(within, 0, vp_max2(0, extent - 1));

fn vp_replace_len_ok(reset: int, size: int, w_len: int) -> int =
  (reset != 0) ? 1 : ((size == w_len) ? 1 : ((size == 0) ? 1 : 0));

fn vp_measure_action(has_pos: int, old_h: int, new_h: int, estimate: int, measurements: int) -> int =
  (has_pos == 0) ? 0 :
  ((new_h < 1) ? 0 :
   ((old_h == new_h) ? 0 :
    ((new_h != estimate) ?
      ((measurements > 0) ? 1 : ((old_h != estimate) ? 2 : 0)) :
      ((old_h != estimate) ? 2 : 0))));

fn vp_range_empty(size: int, extent: int) -> int =
  (size == 0) ? 1 : ((extent == 0) ? 1 : 0);

fn vp_range_top(top: int, total: int, extent: int) -> int =
  vp_clamp(top, 0, vp_max2(0, total - extent));

fn vp_scroll_seg_ok(extent: int, capacity: int) -> int =
  (extent >= 1) ? ((capacity >= extent) ? 1 : 0) : 0;

fn vp_scroll_height(total: int, capacity: int) -> int =
  vp_min2(total, capacity);

fn vp_scroll_max_origin(total: int, height: int) -> int =
  vp_max2(0, total - height);

fn vp_demand_range_ok(start: int, end: int, count: int) -> int =
  (start <= end) ? ((end <= count) ? 1 : 0) : 0;

fn vp_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? vp_clamp(a, b, c) :
  ((op == 1) ? vp_window_bounds_ok(a, b, c) :
   ((op == 2) ? vp_tracked_ok(a, b, c, d, e, f) :
    ((op == 3) ? vp_geometry_ok(a, b, c) :
     ((op == 4) ? vp_stride(a, b) :
      ((op == 5) ? vp_covers(a, b, c, d) :
       ((op == 6) ? vp_total_extent(a, b, c) :
        vp_anchored_offset(a, b, c)))))));

fn vp_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 8) ? vp_replace_len_ok(a, b, c) :
  ((op == 9) ? vp_measure_action(a, b, c, d, e) :
   ((op == 10) ? vp_range_empty(a, b) :
    ((op == 11) ? vp_range_top(a, b, c) :
     ((op == 12) ? vp_scroll_seg_ok(a, b) :
      ((op == 13) ? vp_scroll_height(a, b) :
       ((op == 14) ? vp_scroll_max_origin(a, b) :
        ((op == 15) ? vp_demand_range_ok(a, b, c) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? vp_dispatch_lo(op, a, b, c, d, e, f) : vp_dispatch_hi(op, a, b, c, d, e);
