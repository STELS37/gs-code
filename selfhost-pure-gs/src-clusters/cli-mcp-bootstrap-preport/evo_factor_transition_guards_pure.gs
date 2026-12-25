// Pure-GS zero-libc port of src/evolution.mjs depthIndex/matchTransition/factorTransitions guards (W80).
// Mirrors lines 2620-2688.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: depth_step(is_base, best_child_depth) -> 0 base, -1 none, else best+1
//   mode=2: match_step_action(type_eq, is_base, has_bind, hash_eq, seen, fields_eq) -> 0 descend, 1 bind, 2 skip, 3 abort
//   mode=3: factor_entry_ok(max_iters, root_depth) -> 1 ok, 0 skip
//   mode=4: factor_state_action(is_base, depth, max_iters) -> 0 expand, 1 yield, 2 skip_short, 3 stop_depth
//   mode=5: prefix_edge_ok(has_prefix, prefix_depth) -> 1 ok, 0 skip
//   mode=6: same_fields_ok(arity_a, arity_b, field_hash_eq) -> 1 ok, 0 mismatch

fn depth_step(is_base:int, best_child_depth:int) -> int =
  is_base != 0 ? 0 : (best_child_depth < 0 ? -1 : best_child_depth + 1);

fn match_step_action(type_eq:int, is_base:int, has_bind:int, hash_eq:int, seen:int, fields_eq:int) -> int =
  type_eq == 0 ? 3 :
  (is_base != 0 ? ((has_bind != 0 && hash_eq == 0) ? 3 : 1) :
  (seen != 0 ? 2 :
  (fields_eq == 0 ? 3 : 0)));

fn factor_entry_ok(max_iters:int, root_depth:int) -> int =
  (max_iters >= 2 && root_depth >= 2) ? 1 : 0;

fn factor_state_action(is_base:int, depth:int, max_iters:int) -> int =
  is_base != 0 ? (depth < 2 ? 2 : 1) :
  (depth >= max_iters ? 3 : 0);

fn prefix_edge_ok(has_prefix:int, prefix_depth:int) -> int =
  (has_prefix != 0 && prefix_depth >= 0) ? 1 : 0;

fn same_fields_ok(arity_a:int, arity_b:int, field_hash_eq:int) -> int =
  (arity_a >= 0 && arity_a == arity_b && field_hash_eq != 0) ? 1 : 0;

fn selftest() -> int =
  depth_step(1, 5) != 0 ? 1 :
  (depth_step(0, 2) != 3 ? 2 :
  (depth_step(0, -1) != -1 ? 3 :
  (match_step_action(0, 1, 0, 0, 0, 1) != 3 ? 4 :
  (match_step_action(1, 1, 0, 0, 0, 0) != 1 ? 5 :
  (match_step_action(1, 1, 1, 0, 0, 0) != 3 ? 6 :
  (match_step_action(1, 0, 0, 0, 1, 0) != 2 ? 7 :
  (match_step_action(1, 0, 0, 0, 0, 1) != 0 ? 8 :
  (factor_entry_ok(2, 2) != 1 ? 9 :
  (factor_entry_ok(2, 1) != 0 ? 10 :
  (factor_state_action(1, 1, 12) != 2 ? 11 :
  (factor_state_action(1, 3, 12) != 1 ? 12 :
  (prefix_edge_ok(1, 0) != 1 ? 13 :
  (same_fields_ok(2, 2, 1) != 1 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? depth_step(a, b) :
  (mode == 2 ? match_step_action(a, b, c, d, e, f) :
  (mode == 3 ? factor_entry_ok(a, b) :
  (mode == 4 ? factor_state_action(a, b, c) :
  (mode == 5 ? prefix_edge_ok(a, b) :
  (mode == 6 ? same_fields_ok(a, b, c) : -99))))));
