// Pure-GS native presentation layout, vector, repeat & binding validation core
// Extracted from gs-code/src/native-presentation.mjs (11,176 B, 174 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: pr_positive(n)                                             // n >= 1
//   1: pr_depth_ok(depth)                                         // depth <= 128
//   2: pr_tone_ok(tone)                                           // 0..3 (normal,hero,subtle,bare)
//   3: pr_layer_ok(layer)                                         // layer >= 0
//   4: pr_span_ok(has_parent_cols, span, parent_cols)             // 1 <= span <= parent_cols
//   5: pr_emit_span(span)                                         // span != 1
//   6: pr_grid_ok(columns, min_width, gap)                        // cols>=1, minW>=1, gap>=0
//   7: pr_repeat_ok(in_repeat, gap, has_vp, vp, has_est, est)
//   8: pr_repeat_eff_estimate(has_vp, has_est, est)               // default 128 when vp set
//   9: pr_scene_ok(width, height)                                 // width>=1 && height>=1
//  10: pr_vector_material_ok(has_color, has_gradient)             // XOR
//  11: pr_vector_eff_stroke(has_stroke, stroke)                   // default 2
//  12: pr_link_ok(is_item_key, in_repeat, req_type, actual_type)  // 0=any,1=int,2=bool,3=ints
//  13: pr_vector_kernel_flags(kind, has_transform)                // bit0=curve, bit1=path
//  14: pr_bound_param_ok(in_repeat, is_item_key, param_type)      // in_repeat & item.key & int
//  15: pr_node_kind_ok(kind)                                      // 0..7

fn pr_positive(n: int) -> int =
  (n >= 1) ? 1 : 0;

fn pr_depth_ok(depth: int) -> int =
  (depth <= 128) ? 1 : 0;

fn pr_tone_ok(tone: int) -> int =
  (tone >= 0 && tone <= 3) ? 1 : 0;

fn pr_layer_ok(layer: int) -> int =
  (layer >= 0) ? 1 : 0;

fn pr_span_ok(has_parent_cols: int, span: int, parent_cols: int) -> int =
  (has_parent_cols == 1 && span >= 1 && span <= parent_cols) ? 1 : 0;

fn pr_emit_span(span: int) -> int =
  (span != 1) ? 1 : 0;

fn pr_grid_ok(columns: int, min_width: int, gap: int) -> int =
  (columns >= 1 && min_width >= 1 && gap >= 0) ? 1 : 0;

fn pr_repeat_ok(in_repeat: int, gap: int, has_vp: int, vp: int, has_est: int, est: int) -> int =
  (in_repeat == 0 && gap >= 0 &&
    ((has_vp == 1 && vp >= 1 && (has_est == 0 || est >= 1)) ||
     (has_vp == 0 && has_est == 0))) ? 1 : 0;

fn pr_repeat_eff_estimate(has_vp: int, has_est: int, est: int) -> int =
  (has_vp == 0) ? 0 : ((has_est == 1) ? est : 128);

fn pr_scene_ok(width: int, height: int) -> int =
  (width >= 1 && height >= 1) ? 1 : 0;

fn pr_vector_material_ok(has_color: int, has_gradient: int) -> int =
  (has_color != has_gradient) ? 1 : 0;

fn pr_vector_eff_stroke(has_stroke: int, stroke: int) -> int =
  (has_stroke == 1) ? stroke : 2;

fn pr_link_ok(is_item_key: int, in_repeat: int, req_type: int, actual_type: int) -> int =
  (is_item_key == 1)
    ? ((in_repeat == 1 && (req_type == 0 || req_type == 1)) ? 1 : 0)
    : ((req_type == 0 || actual_type == req_type) ? 1 : 0);

fn pr_vector_kernel_flags(kind: int, has_transform: int) -> int =
  ((kind == 6 || kind == 5 || (kind == 4 && has_transform == 1)) ? 1 : 0) +
  ((kind == 6) ? 2 : 0);

fn pr_bound_param_ok(in_repeat: int, is_item_key: int, param_type: int) -> int =
  (in_repeat == 1 && is_item_key == 1 && param_type == 1) ? 1 : 0;

fn pr_node_kind_ok(kind: int) -> int =
  (kind >= 0 && kind <= 7) ? 1 : 0;

fn pr_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? pr_positive(s1) :
  ((op == 1) ? pr_depth_ok(s1) :
  ((op == 2) ? pr_tone_ok(s1) :
  ((op == 3) ? pr_layer_ok(s1) :
  ((op == 4) ? pr_span_ok(s1, s2, s3) :
  ((op == 5) ? pr_emit_span(s1) :
  ((op == 6) ? pr_grid_ok(s1, s2, s3) : pr_repeat_ok(s1, s2, s3, s4, s5, s6)))))));

fn pr_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? pr_repeat_eff_estimate(s1, s2, s3) :
  ((op == 9) ? pr_scene_ok(s1, s2) :
  ((op == 10) ? pr_vector_material_ok(s1, s2) :
  ((op == 11) ? pr_vector_eff_stroke(s1, s2) :
  ((op == 12) ? pr_link_ok(s1, s2, s3, s4) :
  ((op == 13) ? pr_vector_kernel_flags(s1, s2) :
  ((op == 14) ? pr_bound_param_ok(s1, s2, s3) :
  ((op == 15) ? pr_node_kind_ok(s1) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? pr_lo(op, s1, s2, s3, s4, s5, s6) : pr_hi(op, s1, s2, s3, s4);
