// Pillar 5 pure-GS Finite State Machine: BillingOrderMachine
// States: 0=Pending, 1=Authorized, 2=Captured, 3=Settled, 4=Refunded (terminal), 5=Cancelled (terminal)
// Events: 1=Authorize, 2=Capture, 3=Settle, 4=Refund, 5=Cancel
// Flags:  0=normal, 1=fraud_hold
// Returns: next_state (0..5) on valid transition, -1 on forbidden/invalid transition.
// Sentinel state==99 runs deadlock-freedom (non-terminal 0..3) + terminal soundness (4..5) + forbidden checks.
fn bo_step(st:int, ev:int, flags:int) -> int =
  (st < 0 || st > 5 || flags < 0 || flags > 1) ? -1 :
  st == 0 ? (ev == 1 && flags == 0 ? 1 : ev == 5 ? 5 : -1) :
  st == 1 ? (ev == 2 && flags == 0 ? 2 : ev == 5 ? 5 : -1) :
  st == 2 ? (ev == 3 && flags == 0 ? 3 : ev == 4 ? 4 : -1) :
  st == 3 ? (ev == 4 ? 4 : -1) :
  -1;

fn bo_has_exit(st:int) -> int =
  (bo_step(st, 1, 0) >= 0 || bo_step(st, 2, 0) >= 0 ||
   bo_step(st, 3, 0) >= 0 || bo_step(st, 4, 0) >= 0 ||
   bo_step(st, 5, 0) >= 0) ? 1 : 0;

fn bo_selftest() -> int =
  let live_ok = (bo_has_exit(0) == 1 && bo_has_exit(1) == 1 &&
                 bo_has_exit(2) == 1 && bo_has_exit(3) == 1) ? 1 : 0 in
  let term_ok = (bo_has_exit(4) == 0 && bo_has_exit(5) == 0) ? 1 : 0 in
  let forbid_ok = (bo_step(0, 2, 0) == -1 && bo_step(0, 3, 0) == -1 &&
                   bo_step(4, 4, 0) == -1 && bo_step(5, 1, 0) == -1 &&
                   bo_step(0, 1, 1) == -1 && bo_step(1, 2, 1) == -1) ? 1 : 0 in
  let happy_ok = (bo_step(0, 1, 0) == 1 && bo_step(1, 2, 0) == 2 &&
                  bo_step(2, 3, 0) == 3 && bo_step(3, 4, 0) == 4 &&
                  bo_step(0, 5, 0) == 5 && bo_step(1, 5, 0) == 5) ? 1 : 0 in
  (live_ok == 1 && term_ok == 1 && forbid_ok == 1 && happy_ok == 1) ? 0 : 3;

fn billing_order_eval(st:int, ev:int, flags:int) -> int =
  st == 99 ? bo_selftest() : bo_step(st, ev, flags);
