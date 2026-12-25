// Pure-GS zero-libc port of src/evolution.mjs substitute & composePortableRecipes guards (W77).
// Mirrors lines 2390-2465.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: subst_pair_action(type_eq, is_var, has_prior, prior_eq, seen, shape_eq) -> 0 descend, 1 bind, 2 skip, 3 abort
//   mode=2: component_args_ok(all_types_match) -> 1 ok, 0 reject
//   mode=3: compose_min_iters_ok(max_iterations) -> 1 ok (>=2), 0 skip
//   mode=4: state_revisit_skip(is_visited, prev_depth, new_depth) -> 1 skip, 0 explore
//   mode=5: slot_type_ok(slot_exists, type_eq) -> 1 ok, 0 reject
//   mode=6: replace_node_action(is_target, is_leaf, all_args_same) -> 0 reuse, 1 replace, 2 rebuild

fn subst_pair_action(type_eq:int, is_var:int, has_prior:int, prior_eq:int, seen:int, shape_eq:int) -> int =
  type_eq == 0 ? 3 :
  (is_var != 0 ? ((has_prior != 0 && prior_eq == 0) ? 3 : 1) :
  (seen != 0 ? 2 :
  (shape_eq == 0 ? 3 : 0)));

fn component_args_ok(all_types_match:int) -> int =
  all_types_match != 0 ? 1 : 0;

fn compose_min_iters_ok(max_iterations:int) -> int =
  max_iterations >= 2 ? 1 : 0;

fn state_revisit_skip(is_visited:int, prev_depth:int, new_depth:int) -> int =
  (is_visited != 0 && prev_depth <= new_depth) ? 1 : 0;

fn slot_type_ok(slot_exists:int, type_eq:int) -> int =
  (slot_exists != 0 && type_eq != 0) ? 1 : 0;

fn replace_node_action(is_target:int, is_leaf:int, all_args_same:int) -> int =
  is_target != 0 ? 1 :
  ((is_leaf != 0 || all_args_same != 0) ? 0 : 2);

fn selftest() -> int =
  subst_pair_action(0, 1, 0, 0, 0, 1) != 3 ? 1 :
  (subst_pair_action(1, 1, 0, 0, 0, 0) != 1 ? 2 :
  (subst_pair_action(1, 1, 1, 0, 0, 0) != 3 ? 3 :
  (subst_pair_action(1, 0, 0, 0, 1, 0) != 2 ? 4 :
  (subst_pair_action(1, 0, 0, 0, 0, 0) != 3 ? 5 :
  (subst_pair_action(1, 0, 0, 0, 0, 1) != 0 ? 6 :
  (component_args_ok(1) != 1 ? 7 :
  (compose_min_iters_ok(2) != 1 ? 8 :
  (compose_min_iters_ok(1) != 0 ? 9 :
  (state_revisit_skip(1, 2, 3) != 1 ? 10 :
  (state_revisit_skip(1, 4, 3) != 0 ? 11 :
  (slot_type_ok(1, 1) != 1 ? 12 :
  (replace_node_action(1, 0, 1) != 1 ? 13 :
  (replace_node_action(0, 0, 0) != 2 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? subst_pair_action(a, b, c, d, e, f) :
  (mode == 2 ? component_args_ok(a) :
  (mode == 3 ? compose_min_iters_ok(a) :
  (mode == 4 ? state_revisit_skip(a, b, c) :
  (mode == 5 ? slot_type_ok(a, b) :
  (mode == 6 ? replace_node_action(a, b, c) : -99))))));
