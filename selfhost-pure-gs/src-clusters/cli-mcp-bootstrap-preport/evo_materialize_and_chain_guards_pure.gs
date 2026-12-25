// Pure-GS zero-libc port of src/evolution.mjs materializePortableComponents & transition guards (W79).
// Mirrors lines 2534-2614.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: materialize_needed(selected_count) -> 1 yes, 0 passthrough
//   mode=2: recipe_link_ok(has_recipe, schema_eq, decls_len) -> 0 reject, 1 link_only, 2 link_add
//   mode=3: fragment_step_action(has_comp_recipe, has_fn, bound_ok) -> 0 passthrough, 1 emit, 2 reject
//   mode=4: goal_baseline_guard_ok(is_baseline, is_lit, guard_true) -> 1 ok, 0 skip
//   mode=5: transition_eligible(type_match, has_args, contains_before) -> 1 ok, 0 skip
//   mode=6: is_ring_family_eligible(has_ring_root) -> 1 yes, 0 no

fn materialize_needed(selected_count:int) -> int =
  selected_count > 0 ? 1 : 0;

fn recipe_link_ok(has_recipe:int, schema_eq:int, decls_len:int) -> int =
  (has_recipe == 0 || schema_eq == 0) ? 0 :
  (decls_len > 0 ? 2 : 1);

fn fragment_step_action(has_comp_recipe:int, has_fn:int, bound_ok:int) -> int =
  has_comp_recipe == 0 ? 0 :
  ((has_fn != 0 && bound_ok != 0) ? 1 : 2);

fn goal_baseline_guard_ok(is_baseline:int, is_lit:int, guard_true:int) -> int =
  (is_baseline != 0 && is_lit != 0 && guard_true != 0) ? 1 : 0;

fn transition_eligible(type_match:int, has_args:int, contains_before:int) -> int =
  (type_match != 0 && has_args != 0 && contains_before != 0) ? 1 : 0;

fn is_ring_family_eligible(has_ring_root:int) -> int =
  has_ring_root != 0 ? 1 : 0;

fn selftest() -> int =
  materialize_needed(0) != 0 ? 1 :
  (materialize_needed(2) != 1 ? 2 :
  (recipe_link_ok(0, 1, 0) != 0 ? 3 :
  (recipe_link_ok(1, 1, 0) != 1 ? 4 :
  (recipe_link_ok(1, 1, 3) != 2 ? 5 :
  (fragment_step_action(0, 0, 0) != 0 ? 6 :
  (fragment_step_action(1, 1, 1) != 1 ? 7 :
  (fragment_step_action(1, 0, 1) != 2 ? 8 :
  (goal_baseline_guard_ok(1, 1, 1) != 1 ? 9 :
  (goal_baseline_guard_ok(0, 1, 1) != 0 ? 10 :
  (transition_eligible(1, 1, 1) != 1 ? 11 :
  (is_ring_family_eligible(1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? materialize_needed(a) :
  (mode == 2 ? recipe_link_ok(a, b, c) :
  (mode == 3 ? fragment_step_action(a, b, c) :
  (mode == 4 ? goal_baseline_guard_ok(a, b, c) :
  (mode == 5 ? transition_eligible(a, b, c) :
  (mode == 6 ? is_ring_family_eligible(a) : -99))))));
