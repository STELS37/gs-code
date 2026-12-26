fn aligned_range_valid(start: int, end: int, origins_eq: int, strides_eq: int) -> int =
  (end >= start && origins_eq == 1 && strides_eq == 1) ? 1 : 0;

fn aligned_view_bounds_ok(offset: int, stride: int, count: int, v_len: int) -> int =
  (offset < v_len && count > 0 && (offset + stride * (count - 1)) < v_len) ? 1 : 0;

fn normalize_side(offset: int, last: int, boundary: int) -> int =
  (offset < boundary && last < boundary) ? 1 :
  (offset >= boundary && last >= boundary) ? 2 : 0;

fn split_pos_forward(boundary: int, offset: int, stride: int) -> int =
  (stride > 0 && boundary > offset) ? ((boundary - offset + stride - 1) / stride) : 0;

fn split_valid(at: int, count: int) -> int =
  (at > 0 && at < count) ? 1 : 0;

fn split_distance(count: int, at: int) -> int =
  count >= (2 * at) ? (count - (2 * at)) : ((2 * at) - count);

fn proj_retained_ok(has_children: int, left_same: int, right_same: int) -> int =
  (has_children == 1 && left_same == 1 && right_same == 1) ? 1 : 0;

fn proj_combine_bytes(left_bytes: int, right_bytes: int) -> int =
  96 + left_bytes + right_bytes;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 31702 :
  op == 1 ? aligned_range_valid(a, b, c, d) :
  op == 2 ? aligned_view_bounds_ok(a, b, c, d) :
  op == 3 ? normalize_side(a, b, c) :
  op == 4 ? split_pos_forward(a, b, c) :
  op == 5 ? split_valid(a, b) :
  op == 6 ? split_distance(a, b) :
  op == 7 ? proj_retained_ok(a, b, c) :
  op == 8 ? proj_combine_bytes(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
