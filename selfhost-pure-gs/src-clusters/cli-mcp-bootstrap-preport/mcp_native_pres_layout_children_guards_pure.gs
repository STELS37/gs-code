fn pres_stroke_ok(stroke: int) -> int =
  stroke >= 1 ? 1 : 0;

fn pres_motion_ok(duration: int, easing_ok: int) -> int =
  duration >= 1 ? (easing_ok == 1 ? 1 : 0) : 0;

fn pres_item_key_link_ok(repeat_on: int, type_is_int: int) -> int =
  repeat_on == 1 ? (type_is_int == 1 ? 1 : 0) : 0;

fn pres_children_depth_ok(is_arr: int, depth: int) -> int =
  is_arr == 1 ? (depth <= 128 ? 1 : 0) : 0;

fn pres_tone_ok(tone_code: int) -> int =
  tone_code >= 1 ? (tone_code <= 4 ? 1 : 0) : 0;

fn pres_span_ok(span: int, parent_cols: int) -> int =
  span >= 1 ? (span <= parent_cols ? 1 : 0) : 0;

fn pres_grid_ok(cols: int, min_w: int) -> int =
  cols >= 1 ? (min_w >= 1 ? 1 : 0) : 0;

fn pres_repeat_viewport_ok(has_vp: int, vp: int, has_est: int, est: int, nested: int) -> int =
  nested == 1 ? 0 :
  (has_vp == 1 ? (vp >= 1 ? (has_est == 0 ? 1 : (est >= 1 ? 1 : 0)) : 0) : (has_est == 0 ? 1 : 0));

fn pres_action_bound_ok(repeat_on: int, is_item_key: int, param_is_int: int) -> int =
  repeat_on == 1 ? (is_item_key == 1 ? (param_is_int == 1 ? 1 : 0) : 0) : 0;

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? pres_stroke_ok(a) :
  op == 1 ? pres_motion_ok(a, b) :
  op == 2 ? pres_item_key_link_ok(a, b) :
  op == 3 ? pres_children_depth_ok(a, b) :
  op == 4 ? pres_tone_ok(a) :
  op == 5 ? pres_span_ok(a, b) :
  op == 6 ? pres_grid_ok(a, b) :
  op == 7 ? pres_repeat_viewport_ok(a, b, c, d, e) :
  op == 8 ? pres_action_bound_ok(a, b, c) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e);
