// Pure-GS zero-libc port of src/evolution.mjs bindParameters & instantiateParametricTransition guards (W73).
// Mirrors lines 2140-2175.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: work_budget_ok(work) -> 1 ok (0..100000), 0 abort
//   mode=2: types_match(type_a, type_b) -> 1 match, 0 mismatch
//   mode=3: bind_param_decision(is_var, has_prefix, has_prior, hash_match) -> 0 descend, 1 bind_ok, 2 conflict
//   mode=4: node_shape_match(op_eq, name_eq, val_eq, arity_a, arity_b) -> 1 match, 0 mismatch
//   mode=5: instantiate_guard(sig_eq, root_eq, is_ring, bindings_eq, chain_ok) -> 1 ok, 0 reject
//   mode=6: has_source_role(source_role_present) -> 1 yes, 0 no

fn work_budget_ok(work:int) -> int =
  (work >= 0 && work <= 100000) ? 1 : 0;

fn types_match(type_a:int, type_b:int) -> int =
  type_a == type_b ? 1 : 0;

fn bind_param_decision(is_var:int, has_prefix:int, has_prior:int, hash_match:int) -> int =
  (is_var != 0 && has_prefix != 0) ? (has_prior != 0 ? (hash_match != 0 ? 1 : 2) : 1) : 0;

fn node_shape_match(op_eq:int, name_eq:int, val_eq:int, arity_a:int, arity_b:int) -> int =
  (op_eq != 0 && name_eq != 0 && val_eq != 0 && arity_a >= 0 && arity_a == arity_b) ? 1 : 0;

fn instantiate_guard(sig_eq:int, root_eq:int, is_ring:int, bindings_eq:int, chain_ok:int) -> int =
  (sig_eq != 0 && root_eq != 0 && is_ring != 0 && bindings_eq != 0 && chain_ok != 0) ? 1 : 0;

fn has_source_role(source_role_present:int) -> int =
  source_role_present != 0 ? 1 : 0;

fn selftest() -> int =
  work_budget_ok(100000) != 1 ? 1 :
  (work_budget_ok(100001) != 0 ? 2 :
  (types_match(3, 3) != 1 ? 3 :
  (types_match(3, 4) != 0 ? 4 :
  (bind_param_decision(1, 1, 0, 0) != 1 ? 5 :
  (bind_param_decision(1, 1, 1, 1) != 1 ? 6 :
  (bind_param_decision(1, 1, 1, 0) != 2 ? 7 :
  (bind_param_decision(0, 1, 0, 0) != 0 ? 8 :
  (node_shape_match(1, 1, 1, 2, 2) != 1 ? 9 :
  (node_shape_match(1, 1, 1, 2, 3) != 0 ? 10 :
  (instantiate_guard(1, 1, 1, 1, 1) != 1 ? 11 :
  (has_source_role(1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? work_budget_ok(a) :
  (mode == 2 ? types_match(a, b) :
  (mode == 3 ? bind_param_decision(a, b, c, d) :
  (mode == 4 ? node_shape_match(a, b, c, d, e) :
  (mode == 5 ? instantiate_guard(a, b, c, d, e) :
  (mode == 6 ? has_source_role(a) : -99))))));
