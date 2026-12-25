// Pure-GS zero-libc port of src/evolution.mjs acceptedTransitionAlternatives & bind guards (W71).
// Mirrors lines 2096-2140.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: transition_pair_eligible(has_old, has_next, sig_eq, params_eq, body_eq) -> 1/0
//   mode=2: select_certified_alt(alt0_ok, alt1_ok) -> 0, 1, or -1
//   mode=3: should_skip_goal_group(old_len, next_len) -> 1 skip, 0 ok
//   mode=4: bind_action(in_seen, same_seen_target, is_param, in_bindings, same_bound)
//           -> 0 ok, 1 mismatch, 2 bind-new, 3 recurse
//   mode=5: is_ring_body_change(sig_eq, body_eq) -> 1 if sig_eq && !body_eq, 0 else

fn transition_pair_eligible(has_old:int, has_next:int, sig_eq:int, params_eq:int, body_eq:int) -> int =
  (has_old != 0 && has_next != 0 && sig_eq != 0 && params_eq != 0 && body_eq == 0) ? 1 : 0;

fn select_certified_alt(alt0_ok:int, alt1_ok:int) -> int =
  alt0_ok != 0 ? 0 : (alt1_ok != 0 ? 1 : -1);

fn should_skip_goal_group(old_len:int, next_len:int) -> int =
  old_len != next_len ? 1 : 0;

fn bind_action(in_seen:int, same_seen_target:int, is_param:int, in_bindings:int, same_bound:int) -> int =
  in_seen != 0 ? (same_seen_target != 0 ? 0 : 1) :
  (is_param != 0 ? (in_bindings != 0 ? (same_bound != 0 ? 0 : 1) : 2) : 3);

fn is_ring_body_change(sig_eq:int, body_eq:int) -> int =
  (sig_eq != 0 && body_eq == 0) ? 1 : 0;

fn selftest() -> int =
  transition_pair_eligible(1, 1, 1, 1, 0) != 1 ? 1 :
  (transition_pair_eligible(1, 1, 1, 1, 1) != 0 ? 2 :
  (transition_pair_eligible(1, 0, 1, 1, 0) != 0 ? 3 :
  (select_certified_alt(1, 1) != 0 ? 4 :
  (select_certified_alt(0, 1) != 1 ? 5 :
  (select_certified_alt(0, 0) != -1 ? 6 :
  (should_skip_goal_group(2, 3) != 1 ? 7 :
  (bind_action(1, 1, 0, 0, 0) != 0 ? 8 :
  (bind_action(1, 0, 0, 0, 0) != 1 ? 9 :
  (bind_action(0, 0, 1, 0, 0) != 2 ? 10 :
  (bind_action(0, 0, 0, 0, 0) != 3 ? 11 :
  (is_ring_body_change(1, 0) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? transition_pair_eligible(a, b, c, d, e) :
  (mode == 2 ? select_certified_alt(a, b) :
  (mode == 3 ? should_skip_goal_group(a, b) :
  (mode == 4 ? bind_action(a, b, c, d, e) :
  (mode == 5 ? is_ring_body_change(a, b) : -99)))));
