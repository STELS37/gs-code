fn repeat_flow_mode(fields_len: int, guarded: int) -> int =
  fields_len == 0 ? 0 : (guarded == 1 ? 2 : 1);

fn repeat_admit_terms(stable_len: int, guarded: int) -> int =
  1 + (stable_len > 0 ? 1 : 0) + (guarded == 1 ? 1 : 0);

fn pres_shape_ok(is_obj: int, missing_req: int, has_extra: int) -> int =
  is_obj == 1 ? (missing_req == 0 ? (has_extra == 0 ? 1 : 0) : 0) : 0;

fn pres_identity_ok(valid_name: int, already_seen: int) -> int =
  valid_name == 1 ? (already_seen == 0 ? 1 : 0) : 0;

fn pres_material_xor(has_color: int, has_gradient: int) -> int =
  has_color == 1 ? (has_gradient == 0 ? 1 : 0) : (has_gradient == 1 ? 1 : 0);

fn pres_has_curve(kind_code: int, has_transform: int) -> int =
  kind_code == 1 ? 1 : (kind_code == 2 ? 1 : (kind_code == 3 ? (has_transform == 1 ? 1 : 0) : 0));

fn pres_path_fill_ok(fill_code: int) -> int =
  fill_code >= 1 ? (fill_code <= 2 ? 1 : 0) : 0;

fn pres_gradient_ok(colors_ok: int, slots_ok: int) -> int =
  colors_ok == 1 ? (slots_ok == 1 ? 1 : 0) : 0;

fn pres_default_layout_grids(views_len: int) -> int =
  views_len > 0 ? 3 : 2;

fn dispatch(op: int, a: int, b: int, c: int) -> int =
  op == 0 ? repeat_flow_mode(a, b) :
  op == 1 ? repeat_admit_terms(a, b) :
  op == 2 ? pres_shape_ok(a, b, c) :
  op == 3 ? pres_identity_ok(a, b) :
  op == 4 ? pres_material_xor(a, b) :
  op == 5 ? pres_has_curve(a, b) :
  op == 6 ? pres_path_fill_ok(a) :
  op == 7 ? pres_gradient_ok(a, b) :
  op == 8 ? pres_default_layout_grids(a) :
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
  dispatch(op, a, b, c);
