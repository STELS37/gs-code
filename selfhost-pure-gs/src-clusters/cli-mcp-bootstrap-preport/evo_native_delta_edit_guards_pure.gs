fn affine_plan_flags(fixed_mult: int, zero_offset: int) -> int =
  fixed_mult + 2 * zero_offset;

fn affine_prefer_relative(prefer_rel: int, a: int, b: int) -> int =
  (prefer_rel != 0 && a == 0 && b != 0) ? 1 : 0;

fn affine_index_sensitive(a: int, b: int) -> int =
  (a != 0 || b != 0) ? 1 : 0;

fn finite_combine_idx(left_val: int, right0: int, right1: int) -> int =
  left_val == 0 ? right0 : right1;

fn vector_accept_seed(is_array: int, len: int, width: int) -> int =
  (is_array == 1 && len == width) ? 1 : 0;

fn transition_cache_hit(has_prior: int, has_pos: int) -> int =
  (has_prior == 1 && has_pos == 1) ? 1 : 0;

fn delta_shifted_span(shift: int, at: int, last: int) -> int =
  (shift != 0 && at >= last) ? (at - last) : 0;

fn delta_len_match(next_len: int, delta_len: int) -> int =
  next_len == delta_len ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32201 :
  op == 1 ? affine_plan_flags(a, b) :
  op == 2 ? affine_prefer_relative(a, b, c) :
  op == 3 ? affine_index_sensitive(a, b) :
  op == 4 ? finite_combine_idx(a, b, c) :
  op == 5 ? vector_accept_seed(a, b, c) :
  op == 6 ? transition_cache_hit(a, b) :
  op == 7 ? delta_shifted_span(a, b, c) :
  op == 8 ? delta_len_match(a, b) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
