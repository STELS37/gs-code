fn mat_has_material(has_grad: int, has_opacity: int) -> int =
  (has_grad == 1) ? 1 : ((has_opacity == 1) ? 1 : 0);

fn mat_rgb_color_ok(is_str: int, len: int, starts_hash: int, bad_hex: int) -> int =
  (is_str == 1) ?
    ((len == 7) ?
      ((starts_hash == 1) ?
        ((bad_hex == 0) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn mat_default_opacity(has_opacity: int, val: int) -> int =
  (has_opacity == 1) ? val : 255;

fn mat_opacity_changed(next: int, cur: int) -> int =
  (next != cur) ? 1 : 0;

fn mat_slot_valid(slot_id: int, has_coords: int) -> int =
  (slot_id == 0) ? 1 :
  (slot_id <= 4) ? ((has_coords == 1) ? 1 : 0) : 0;

fn mat_slot_bound(slot_id: int, width: int, height: int) -> int =
  (slot_id == 0) ? 255 :
  (slot_id == 1) ? width :
  (slot_id == 2) ? height :
  (slot_id == 3) ? width :
  (slot_id == 4) ? height : 0;

fn mat_coord_changed(next: int, cur: int) -> int =
  (next != cur) ? 1 : 0;

fn mat_pack_abgr(r: int, g: int, b: int) -> int =
  4278190080 + r + (g * 256) + (b * 65536);

fn mat_transfer_stride(range: int) -> int =
  range + 1;

fn mat_transfer_table_len(range: int) -> int =
  1024 * (range + 1);

fn mat_transfer_range_ok(hi: int, lo: int, range: int) -> int =
  (hi >= lo) ? (((hi - lo) <= range) ? 1 : 0) : 0;

fn mat_transfer_offset(t: int, c: int, stride: int) -> int =
  ((t * 4) + c) * stride;

fn mat_axis_den(dx: int, dy: int) -> int =
  (dx * dx) + (dy * dy);

fn mat_axis_phase_bounds(n: int, d: int) -> int =
  (n == 0) ? 0 :
  (n >= d) ? 255 : 1;

fn mat_axis_row_mode(den_zero: int, numeric: int, proj_safe: int, step_safe: int) -> int =
  (den_zero == 1) ? 0 :
  (numeric == 0) ? 1 :
  (proj_safe == 0) ? 1 :
  (step_safe == 0) ? 1 : 2;

fn mat_axis_row_strategy(dx_zero: int, numeric: int, n_safe: int) -> int =
  (dx_zero == 1) ? 0 :
  (numeric == 1) ? ((n_safe == 1) ? 1 : 2) : 2;

fn mat_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? mat_has_material(a, b) :
  (op == 1) ? mat_rgb_color_ok(a, b, c, d) :
  (op == 2) ? mat_default_opacity(a, b) :
  (op == 3) ? mat_opacity_changed(a, b) :
  (op == 4) ? mat_slot_valid(a, b) :
  (op == 5) ? mat_slot_bound(a, b, c) :
  (op == 6) ? mat_coord_changed(a, b) :
  (op == 7) ? mat_pack_abgr(a, b, c) :
  (0 - 1);

fn mat_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? mat_transfer_stride(a) :
  (op == 9) ? mat_transfer_table_len(a) :
  (op == 10) ? mat_transfer_range_ok(a, b, c) :
  (op == 11) ? mat_transfer_offset(a, b, c) :
  (op == 12) ? mat_axis_den(a, b) :
  (op == 13) ? mat_axis_phase_bounds(a, b) :
  (op == 14) ? mat_axis_row_mode(a, b, c, d) :
  (op == 15) ? mat_axis_row_strategy(a, b, c) :
  (0 - 1);

fn mat_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? mat_dispatch_lo(op, a, b, c, d, e, f, g) :
    mat_dispatch_hi(op, a, b, c, d, e, f, g);
