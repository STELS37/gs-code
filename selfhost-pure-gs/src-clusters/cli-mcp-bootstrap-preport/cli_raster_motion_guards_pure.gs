// Pure-GS extraction: src/cli.mjs:17226-17325 (reconcileDensity, paintVector, scheduleMotion & renderScene guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn density_timer_action(fixed_raster: int, views_size: int, doc_hidden: int, has_timer: int, density_changed: int) -> int =
  (fixed_raster == 0 && views_size > 0 && doc_hidden == 0) ?
    (has_timer == 0 ? 1 : (density_changed != 0 ? 3 : 0)) :
    (has_timer != 0 ? 2 : 0);

fn has_motion(motion_size: int, raster_active: int, resize_pending: int) -> int =
  (motion_size != 0 || raster_active != 0 || resize_pending != 0) ? 1 : 0;

fn schedule_motion_action(has_motion_flag: int, has_frame: int) -> int =
  (has_motion_flag != 0 && has_frame == 0) ? 1 : 0;

fn vector_paint_mode(has_affine: int, has_command: int, kind_code: int, visible: int) -> int =
  has_affine != 0 ?
    (kind_code == 1 ? (visible != 0 ? 11 : 10) : 12) :
    (has_command == 0 ? 0 :
      (kind_code == 2 ? 21 : (kind_code == 3 ? 22 : 23)));

fn vector_update_route(has_motion_ctrl: int) -> int =
  has_motion_ctrl != 0 ? 2 : 1;

fn scene_render_mode(raster_mode: int, needs_native_raster: int, fixed_raster: int) -> int =
  (raster_mode == 0 && needs_native_raster == 0) ? 0 :
  (fixed_raster != 0 ? 2 : 1);

fn svg_shape_tag(has_transform: int, kind_is_line: int) -> int =
  (has_transform != 0 && kind_is_line == 0) ? 2 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? density_timer_action(a, b, c, d, e) :
  op == 1 ? has_motion(a, b, c) :
  op == 2 ? schedule_motion_action(a, b) :
  op == 3 ? vector_paint_mode(a, b, c, d) :
  op == 4 ? vector_update_route(a) :
  op == 5 ? scene_render_mode(a, b, c) :
  op == 6 ? svg_shape_tag(a, b) : 0;
