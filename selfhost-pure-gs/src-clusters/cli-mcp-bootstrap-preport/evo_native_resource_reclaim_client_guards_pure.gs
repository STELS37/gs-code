fn reclaim_target(before: int, used: int, budget: int) -> int =
  used <= budget ? before : (before > (used - budget) ? (before - (used - budget)) : 0);

fn reclaim_retained_valid(retained: int, before: int) -> int =
  retained <= before ? 1 : 0;

fn reclaim_utility_allowed(utility: int, allowance: int) -> int =
  utility <= allowance ? 1 : 0;

fn reclaim_needs_reset(replayable: int, retained: int) -> int =
  (replayable == 1 && retained != 0) ? 1 : 0;

fn client_begin_reset(active_pins: int, replayable: int) -> int =
  (active_pins != 0 || replayable == 0) ? 1 : 0;

fn client_reserve_reset(has_fb: int, replayable: int, bytes: int, expected_bytes: int) -> int =
  (has_fb == 1 && replayable == 1 && bytes > 0 && expected_bytes > 0 && expected_bytes != bytes) ? 1 : 0;

fn client_end_action(pins: int) -> int =
  pins == 0 ? 0 : (pins == 1 ? 2 : 1);

fn over_budget_bytes(used: int, budget: int) -> int =
  used > budget ? (used - budget) : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 31801 :
  op == 1 ? reclaim_target(a, b, c) :
  op == 2 ? reclaim_retained_valid(a, b) :
  op == 3 ? reclaim_utility_allowed(a, b) :
  op == 4 ? reclaim_needs_reset(a, b) :
  op == 5 ? client_begin_reset(a, b) :
  op == 6 ? client_reserve_reset(a, b, c, d) :
  op == 7 ? client_end_action(a) :
  op == 8 ? over_budget_bytes(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
