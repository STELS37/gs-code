fn rs_needs_scene(has_material_scene: int, has_bezier_or_path: int) -> int =
  (has_material_scene == 1) ? 1 : ((has_bezier_or_path == 1) ? 1 : 0);

fn rs_command_kind(has_matrix: int, has_transform: int, spec_kind: int) -> int =
  (has_matrix == 1) ? spec_kind :
  ((has_transform == 1) ? ((spec_kind != 4) ? 6 : spec_kind) : spec_kind);

fn rs_command_extras_mask(has_matrix: int, spec_kind: int) -> int =
  ((has_matrix == 1) ? 1 : 0) +
  ((spec_kind == 3) ? 2 : 0) +
  ((spec_kind == 4) ? 4 : 0);

fn rs_paint_skip(cmd_eq: int, mat_eq: int, matrix_eq: int) -> int =
  (cmd_eq == 1) ?
    ((mat_eq == 1) ?
      ((matrix_eq == 1) ? 1 : 0)
    : 0)
  : 0;

fn rs_paint_uses_affine(has_affine: int, has_command: int) -> int =
  (has_affine == 1) ? 1 : ((has_command == 1) ? 2 : 3);

fn rs_transform_model_kind(has_transform: int, spec_kind: int) -> int =
  (has_transform == 0) ? 0 :
  (spec_kind == 1) ? 1 :
  (spec_kind == 2) ? 1 :
  (spec_kind == 3) ? 1 : 2;

fn rs_slot_model_route(is_material_slot: int, is_affine_slot: int, has_matrix: int, has_affine: int) -> int =
  (is_material_slot == 1) ? 1 :
  (is_affine_slot == 1) ? ((has_matrix == 1) ? 2 : ((has_affine == 1) ? 3 : 0)) : 4;

fn rs_update_action(has_item: int, model_ok: int, model_changed: int, has_motion: int) -> int =
  (has_item == 0) ? 0 :
  (model_ok == 0) ? 9 :
  (model_changed == 0) ? 1 :
  (has_motion == 1) ? 3 : 2;

fn rs_resize_needed(cur_w: int, cur_h: int, next_w: int, next_h: int) -> int =
  (cur_w == next_w) ? ((cur_h == next_h) ? 0 : 1) : 1;

fn rs_set_reduced_motion_ticks(reduced: int) -> int =
  (reduced == 1) ? 1 : 0;

fn rs_kernel_compat(vector_eq: int, motion_ok: int, affine_ok: int, material_ok: int, curve_ok: int, path_ok: int) -> int =
  (vector_eq == 1) ?
    ((motion_ok == 1) ?
      ((affine_ok == 1) ?
        ((material_ok == 1) ?
          ((curve_ok == 1) ?
            ((path_ok == 1) ? 1 : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn rs_optional_kernel_ok(is_defined: int, eq_expected: int) -> int =
  (is_defined == 0) ? 1 : ((eq_expected == 1) ? 1 : 0);

fn rs_visit_node_match(is_scene_kind: int, id_eq: int) -> int =
  (is_scene_kind == 1) ? ((id_eq == 1) ? 1 : 0) : 0;

fn rs_visit_push_when(has_when: int, depth: int) -> int =
  (has_when == 1) ? (depth + 1) : depth;

fn rs_presentation_visible(cond_count: int, cond_true_count: int) -> int =
  (cond_true_count == cond_count) ? 1 : 0;

fn rs_presentation_status(compat_ok: int, found: int, visible: int) -> int =
  (compat_ok == 0) ? 0 :
  (found == 0) ? 2 :
  (visible == 1) ? 3 : 1;

fn rs_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? rs_needs_scene(a, b) :
  (op == 1) ? rs_command_kind(a, b, c) :
  (op == 2) ? rs_command_extras_mask(a, b) :
  (op == 3) ? rs_paint_skip(a, b, c) :
  (op == 4) ? rs_paint_uses_affine(a, b) :
  (op == 5) ? rs_transform_model_kind(a, b) :
  (op == 6) ? rs_slot_model_route(a, b, c, d) :
  (op == 7) ? rs_update_action(a, b, c, d) :
  (0 - 1);

fn rs_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? rs_resize_needed(a, b, c, d) :
  (op == 9) ? rs_set_reduced_motion_ticks(a) :
  (op == 10) ? rs_kernel_compat(a, b, c, d, e, f) :
  (op == 11) ? rs_optional_kernel_ok(a, b) :
  (op == 12) ? rs_visit_node_match(a, b) :
  (op == 13) ? rs_visit_push_when(a, b) :
  (op == 14) ? rs_presentation_visible(a, b) :
  (op == 15) ? rs_presentation_status(a, b, c) :
  (0 - 1);

fn rs_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? rs_dispatch_lo(op, a, b, c, d, e, f, g) :
    rs_dispatch_hi(op, a, b, c, d, e, f, g);
