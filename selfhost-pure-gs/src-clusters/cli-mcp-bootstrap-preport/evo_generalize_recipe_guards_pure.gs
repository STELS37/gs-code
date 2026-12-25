// Pure-GS zero-libc port of src/evolution.mjs abstractBody/compileGeneralizedRecipe/instantiate guards (W75).
// Mirrors lines 2235-2301.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: abstract_node_action(hash_eq_old, is_invoc, child_missing, is_var, slot_found) -> 0 wrap, 1 base, 2 drop, 3 rename
//   mode=2: recipe_entry_ok(has_patch, unmapped_changed, missing_fn, missing_tpl) -> 1 ok, 0 reject
//   mode=3: instantiate_var_action(is_base, type_eq_body, slot_found, type_eq_param) -> 0 base_ok, 1 param_ok, 2 base_err, 3 param_err
//   mode=4: role_op_needed(has_tpl, expr_hash_eq_body) -> 1 emit, 0 skip
//   mode=5: shape_needed(is_relative) -> 1 compute, 0 null
//   mode=6: roles_cmp_tier(prof_cmp, rel_a, rel_b, role_cmp) -> 0 eq, 1 gt, 2 lt

fn abstract_node_action(hash_eq_old:int, is_invoc:int, child_missing:int, is_var:int, slot_found:int) -> int =
  hash_eq_old != 0 ? 1 :
  ((is_invoc != 0 || child_missing != 0) ? 2 :
  (is_var != 0 ? (slot_found != 0 ? 3 : 2) : 0));

fn recipe_entry_ok(has_patch:int, unmapped_changed:int, missing_fn:int, missing_tpl:int) -> int =
  (has_patch != 0 && unmapped_changed == 0 && missing_fn == 0 && missing_tpl == 0) ? 1 : 0;

fn instantiate_var_action(is_base:int, type_eq_body:int, slot_found:int, type_eq_param:int) -> int =
  is_base != 0 ? (type_eq_body != 0 ? 0 : 2) :
  ((slot_found != 0 && type_eq_param != 0) ? 1 : 3);

fn role_op_needed(has_tpl:int, expr_hash_eq_body:int) -> int =
  (has_tpl != 0 && expr_hash_eq_body == 0) ? 1 : 0;

fn shape_needed(is_relative:int) -> int =
  is_relative == 0 ? 1 : 0;

fn roles_cmp_tier(prof_cmp:int, rel_a:int, rel_b:int, role_cmp:int) -> int =
  prof_cmp != 0 ? (prof_cmp > 0 ? 1 : 2) :
  (rel_a != rel_b ? (rel_a > rel_b ? 1 : 2) :
  (role_cmp != 0 ? (role_cmp > 0 ? 1 : 2) : 0));

fn selftest() -> int =
  abstract_node_action(1, 0, 0, 0, 0) != 1 ? 1 :
  (abstract_node_action(0, 1, 0, 0, 0) != 2 ? 2 :
  (abstract_node_action(0, 0, 0, 1, 1) != 3 ? 3 :
  (abstract_node_action(0, 0, 0, 1, 0) != 2 ? 4 :
  (abstract_node_action(0, 0, 0, 0, 0) != 0 ? 5 :
  (recipe_entry_ok(1, 0, 0, 0) != 1 ? 6 :
  (recipe_entry_ok(0, 0, 0, 0) != 0 ? 7 :
  (instantiate_var_action(1, 1, 0, 0) != 0 ? 8 :
  (instantiate_var_action(1, 0, 0, 0) != 2 ? 9 :
  (instantiate_var_action(0, 0, 1, 1) != 1 ? 10 :
  (instantiate_var_action(0, 0, 1, 0) != 3 ? 11 :
  (role_op_needed(1, 0) != 1 ? 12 :
  (shape_needed(0) != 1 ? 13 :
  (roles_cmp_tier(0, 0, 1, 0) != 2 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? abstract_node_action(a, b, c, d, e) :
  (mode == 2 ? recipe_entry_ok(a, b, c, d) :
  (mode == 3 ? instantiate_var_action(a, b, c, d) :
  (mode == 4 ? role_op_needed(a, b) :
  (mode == 5 ? shape_needed(a) :
  (mode == 6 ? roles_cmp_tier(a, b, c, d) : -99))))));
