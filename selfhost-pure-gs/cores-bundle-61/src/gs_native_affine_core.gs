fn af_affine_det(a: int, b: int, c: int, d: int) -> int =
  (a * d) - (b * c);

fn af_affine_component(a: int, b: int, x: int, y: int, t: int) -> int =
  (a * x) + (b * y) + (t * 1024);

fn af_inside_bound(coord: int, bound: int, sign_pos: int) -> int =
  (sign_pos == 1) ? ((coord >= bound) ? 1 : 0) : ((coord <= bound) ? 1 : 0);

fn af_line_clip_action(ai: int, bi: int) -> int =
  (ai == 0) ? ((bi == 0) ? 0 : 2) : ((bi == 0) ? 3 : 1);

fn af_poly_clip_action(ai: int, bi: int) -> int =
  (ai == 0) ? ((bi == 0) ? 0 : 2) : ((bi == 0) ? 3 : 1);

fn af_unique_pop_last(len: int, first_eq_last: int) -> int =
  (len > 1) ? ((first_eq_last == 1) ? 1 : 0) : 0;

fn af_unique_push(len: int, prev_eq_cur: int) -> int =
  (len == 0) ? 1 : ((prev_eq_cur == 0) ? 1 : 0);

fn af_local_points_count(spec_kind: int) -> int =
  (spec_kind == 1) ? 2 :
  (spec_kind == 2) ? 4 :
  (spec_kind == 3) ? 128 : 0;

fn af_slot_valid(slot_code: int) -> int =
  (slot_code <= 5) ? 1 : 0;

fn af_matrix_set_changed(slot_ok: int, next_eq_cur: int) -> int =
  (slot_ok == 0) ? 0 :
  (next_eq_cur == 1) ? 1 : 2;

fn af_resolve_skip_check(has_cmd: int, dirty: int, has_local: int, vis_eq: int, coords_eq: int) -> int =
  (has_cmd == 0) ? 0 :
  (dirty == 0) ?
    ((has_local == 1) ?
      ((vis_eq == 1) ? ((coords_eq == 1) ? 1 : 2) : 2)
    : 2)
  : 2;

fn af_shape_visible(cmd_vis: int, is_line: int, det_nonzero: int) -> int =
  (cmd_vis == 1) ?
    ((is_line == 1) ? 1 : ((det_nonzero == 1) ? 1 : 0))
  : 0;

fn af_broadphase_outside(x_lt: int, x_gt: int, y_lt: int, y_gt: int) -> int =
  (x_lt == 1) ? 1 :
  (x_gt == 1) ? 1 :
  (y_lt == 1) ? 1 :
  (y_gt == 1) ? 1 : 0;

fn af_geometry_nondeg(is_line: int, point_count: int, area_nonzero: int) -> int =
  (is_line == 1) ? ((point_count == 2) ? 1 : 0) :
  ((point_count >= 3) ? ((area_nonzero == 1) ? 1 : 0) : 0);

fn af_prev_unchanged(has_prev: int, vis_eq: int, coords_eq: int) -> int =
  (has_prev == 1) ?
    ((vis_eq == 1) ? ((coords_eq == 1) ? 1 : 0) : 0)
  : 0;

fn af_round_den_state(is_zero: int, is_neg: int) -> int =
  (is_zero == 1) ? 0 : ((is_neg == 1) ? 2 : 1);

fn af_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? af_affine_det(a, b, c, d) :
  (op == 1) ? af_affine_component(a, b, c, d, e) :
  (op == 2) ? af_inside_bound(a, b, c) :
  (op == 3) ? af_line_clip_action(a, b) :
  (op == 4) ? af_poly_clip_action(a, b) :
  (op == 5) ? af_unique_pop_last(a, b) :
  (op == 6) ? af_unique_push(a, b) :
  (op == 7) ? af_local_points_count(a) :
  (0 - 1);

fn af_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? af_slot_valid(a) :
  (op == 9) ? af_matrix_set_changed(a, b) :
  (op == 10) ? af_resolve_skip_check(a, b, c, d, e) :
  (op == 11) ? af_shape_visible(a, b, c) :
  (op == 12) ? af_broadphase_outside(a, b, c, d) :
  (op == 13) ? af_geometry_nondeg(a, b, c) :
  (op == 14) ? af_prev_unchanged(a, b, c) :
  (op == 15) ? af_round_den_state(a, b) :
  (0 - 1);

fn af_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? af_dispatch_lo(op, a, b, c, d, e, f, g) :
    af_dispatch_hi(op, a, b, c, d, e, f, g);
