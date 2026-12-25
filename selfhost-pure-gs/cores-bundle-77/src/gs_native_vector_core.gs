fn is_valid_kind(kind_code:int) -> int =
  (kind_code >= 1 && kind_code <= 5) ? 1 : 0;

fn vector_coord_key_count(kind_code:int, path_key_count:int) -> int =
  kind_code == 5 ? path_key_count :
  kind_code == 4 ? 8 : 4;

fn is_box_kind(kind_code:int) -> int =
  (kind_code == 1 || kind_code == 2) ? 1 : 0;

fn vector_lower(a:int, b:int) -> int =
  a < b ? a : b;

fn vector_upper(a:int, b:int) -> int =
  a > b ? a : b;

fn vector_coord_clamp(is_neg:int, is_over_len:int, val:int, limit:int) -> int =
  is_neg != 0 ? 0 :
  (is_over_len != 0 || val > limit) ? limit : val;

fn box_visible(x1:int, y1:int, x2:int, y2:int) -> int =
  (x1 != x2 && y1 != y2) ? 1 : 0;

fn line_visible(x1:int, y1:int, x2:int, y2:int) -> int =
  (x1 != x2 || y1 != y2) ? 1 : 0;

fn bezier_visible(x1:int, y1:int, cx1:int, cy1:int, cx2:int, cy2:int, x2:int, y2:int) -> int =
  (cx1 != x1 || cy1 != y1 || cx2 != x1 || cy2 != y1 || x2 != x1 || y2 != y1) ? 1 : 0;

fn vector_geometry_visible(kind_code:int, x1:int, y1:int, x2:int, y2:int, cx1:int, cy1:int, cx2:int, cy2:int) -> int =
  kind_code == 4 ? bezier_visible(x1, y1, cx1, cy1, cx2, cy2, x2, y2) :
  kind_code == 3 ? line_visible(x1, y1, x2, y2) :
  is_box_kind(kind_code) != 0 ? box_visible(x1, y1, x2, y2) : 0;

fn shape_shown(enabled:int, geom_visible:int) -> int =
  (enabled != 0 && geom_visible != 0) ? 1 : 0;

fn resolve_changed(has_prev:int, prev_shown:int, new_shown:int, same_coords:int) -> int =
  (has_prev == 0 || prev_shown != new_shown || same_coords == 0) ? 1 : 0;

fn set_visible_changed(is_bool:int, old_vis:int, new_vis:int) -> int =
  is_bool == 0 ? (0 - 1) :
  old_vis != new_vis ? 1 : 0;

fn set_coord_changed(has_slot:int, valid_int:int, same_val:int) -> int =
  (has_slot == 0 || valid_int == 0) ? (0 - 1) :
  same_val == 0 ? 1 : 0;

fn normalized_box_area(x1:int, y1:int, x2:int, y2:int) -> int =
  (vector_upper(x1, x2) - vector_lower(x1, x2)) * (vector_upper(y1, y2) - vector_lower(y1, y2));

fn classify_resolve_box(enabled:int, x1:int, y1:int, x2:int, y2:int, limit_x:int, limit_y:int) -> int =
  let cx1 = vector_coord_clamp(0, 0, x1, limit_x) in
  let cy1 = vector_coord_clamp(0, 0, y1, limit_y) in
  let cx2 = vector_coord_clamp(0, 0, x2, limit_x) in
  let cy2 = vector_coord_clamp(0, 0, y2, limit_y) in
  shape_shown(enabled, box_visible(vector_lower(cx1, cx2), vector_lower(cy1, cy2), vector_upper(cx1, cx2), vector_upper(cy1, cy2)));

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_valid_kind(s1) :
  s0 == 1 ? vector_coord_key_count(s1, s2) :
  s0 == 2 ? is_box_kind(s1) :
  s0 == 3 ? vector_lower(s1, s2) :
  s0 == 4 ? vector_upper(s1, s2) :
  s0 == 5 ? vector_coord_clamp(s1, s2, s3, s4) :
  s0 == 6 ? box_visible(s1, s2, s3, s4) :
  s0 == 7 ? line_visible(s1, s2, s3, s4) :
  s0 == 8 ? bezier_visible(s1, s2, s3, s4, s5, s6, s7, s8) :
  s0 == 9 ? vector_geometry_visible(s1, s2, s3, s4, s5, s6, s7, s8, s9) :
  s0 == 10 ? shape_shown(s1, s2) :
  s0 == 11 ? resolve_changed(s1, s2, s3, s4) :
  s0 == 12 ? set_visible_changed(s1, s2, s3) :
  s0 == 13 ? set_coord_changed(s1, s2, s3) :
  s0 == 14 ? normalized_box_area(s1, s2, s3, s4) :
  s0 == 15 ? classify_resolve_box(s1, s2, s3, s4, s5, s6, s7) :
  0 - 1;
