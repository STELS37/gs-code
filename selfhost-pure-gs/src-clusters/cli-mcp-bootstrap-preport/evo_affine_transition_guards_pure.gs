// Pure-GS zero-libc port of src/evolution.mjs isRingTransition/affineTransition/affinePrefix/factorAffineTransitions guards (W81).
// Mirrors lines 2696-2765.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: ring_node_ok(is_int, op_kind, args_all_ok) -> op_kind: 0=var, 1=literal, 2=ringOp, 3=other
//   mode=2: affine_term_action(pow0_eq0, pows_len, pow1_eq1) -> 0=offset, 1=scale, 2=reject
//   mode=3: affine_scale_invertible(scale) -> 1 if scale != 0 else 0
//   mode=4: coeff_work(bit_len) -> 1 + ceil(bit_len / 64) for bit_len >= 0 (-1 if invalid)
//   mode=5: affine_prefix_ok(budget_ok, goal_scale, suffix_scale) -> 1 exact div ok, 0 fail
//   mode=6: factor_affine_state_action(is_goal_id, budget_ok, depth, max_iters) -> 0=expand, 1=yield, 2=stop_budget, 3=stop_depth

fn ring_node_ok(is_int:int, op_kind:int, args_all_ok:int) -> int =
  is_int == 0 ? 0 :
  ((op_kind == 0 || op_kind == 1) ? 1 :
  ((op_kind == 2 && args_all_ok != 0) ? 1 : 0));

fn affine_term_action(pow0_eq0:int, pows_len:int, pow1_eq1:int) -> int =
  pow0_eq0 == 0 ? 0 :
  ((pows_len == 2 && pow1_eq1 != 0) ? 1 : 2);

fn affine_scale_invertible(scale:int) -> int =
  scale != 0 ? 1 : 0;

fn coeff_work(bit_len:int) -> int =
  bit_len < 0 ? -1 :
  (bit_len == 0 ? 1 : 1 + (bit_len + 63) / 64);

fn affine_prefix_ok(budget_ok:int, goal_scale:int, suffix_scale:int) -> int =
  (budget_ok != 0 && suffix_scale != 0 && (goal_scale % suffix_scale == 0)) ? 1 : 0;

fn factor_affine_state_action(is_goal_id:int, budget_ok:int, depth:int, max_iters:int) -> int =
  budget_ok == 0 ? 2 :
  (is_goal_id != 0 ? 1 :
  (depth >= max_iters ? 3 : 0));

fn selftest() -> int =
  ring_node_ok(0, 0, 1) != 0 ? 1 :
  (ring_node_ok(1, 0, 0) != 1 ? 2 :
  (ring_node_ok(1, 1, 0) != 1 ? 3 :
  (ring_node_ok(1, 2, 1) != 1 ? 4 :
  (ring_node_ok(1, 2, 0) != 0 ? 5 :
  (ring_node_ok(1, 3, 1) != 0 ? 6 :
  (affine_term_action(0, 3, 0) != 0 ? 7 :
  (affine_term_action(1, 2, 1) != 1 ? 8 :
  (affine_term_action(1, 2, 0) != 2 ? 9 :
  (affine_scale_invertible(0) != 0 ? 10 :
  (affine_scale_invertible(7) != 1 ? 11 :
  (coeff_work(0) != 1 ? 12 :
  (coeff_work(65) != 3 ? 13 :
  (affine_prefix_ok(1, 12, 4) != 1 ? 14 :
  (factor_affine_state_action(0, 1, 12, 12) != 3 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? ring_node_ok(a, b, c) :
  (mode == 2 ? affine_term_action(a, b, c) :
  (mode == 3 ? affine_scale_invertible(a) :
  (mode == 4 ? coeff_work(a) :
  (mode == 5 ? affine_prefix_ok(a, b, c) :
  (mode == 6 ? factor_affine_state_action(a, b, c, d) : -99))))));
