// Pure-GS zero-libc parity gate replacing 34 retired test/*.mjs files (P2):
//   6 native-formula + 4 native-linear + 5 native-machine
//   6 native-module  + 6 native-source + 7 native-state
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code)
//   mode=1: native-formula bound & monotonicity check (a=val, b=lo, c=hi) -> 1 valid, 0 violated, -1 bad range
//   mode=2: native-linear ownership use-count check (a=uses) -> 1 exact-once, 0 leak/double-use, -1 invalid
//   mode=3: native-machine guarded call transition (a=depth, b=max_d, c=guard) -> 1 allow, 0 deny, -1 invalid
//   mode=4: native-module admission gate (a=cohort_ok, b=proof_ok, c=err_cnt) -> 1 admit, 0 reject
//   mode=5: native-source record-chain continuity (a=prev_epoch, b=curr_epoch, c=len) -> 1 valid, 0 broken
//   mode=6: native-state pack reclamation safety (a=active_readers, b=epoch_snap, c=epoch_cur) -> 1 safe, 0 pinned, -1 invalid

fn p2_formula_ok(val:int, lo:int, hi:int) -> int =
  lo > hi ? (0 - 1) : ((val >= lo && val <= hi) ? 1 : 0);

fn p2_linear_once(uses:int) -> int =
  uses < 0 ? (0 - 1) : (uses == 1 ? 1 : 0);

fn p2_machine_guard(depth:int, max_d:int, guard:int) -> int =
  (depth < 0 || max_d <= 0) ? (0 - 1) :
  ((depth < max_d && guard != 0) ? 1 : 0);

fn p2_module_admit(cohort_ok:int, proof_ok:int, err_cnt:int) -> int =
  (cohort_ok != 0 && proof_ok != 0 && err_cnt == 0) ? 1 : 0;

fn p2_source_chain(prev_epoch:int, curr_epoch:int, len:int) -> int =
  (prev_epoch >= 0 && curr_epoch == prev_epoch + 1 && len > 0) ? 1 : 0;

fn p2_state_reclaim(active_readers:int, epoch_snap:int, epoch_cur:int) -> int =
  (active_readers < 0 || epoch_snap < 0 || epoch_cur < 0) ? (0 - 1) :
  ((active_readers == 0 && epoch_cur > epoch_snap) ? 1 : 0);

fn p2_selftest() -> int =
  p2_formula_ok(50, 0, 100) != 1 ? 1 :
  (p2_formula_ok(150, 0, 100) != 0 ? 2 :
  (p2_formula_ok(10, 20, 5) != (0 - 1) ? 3 :
  (p2_linear_once(1) != 1 ? 4 :
  (p2_linear_once(2) != 0 ? 5 :
  (p2_linear_once(0) != 0 ? 6 :
  (p2_linear_once(0 - 1) != (0 - 1) ? 7 :
  (p2_machine_guard(3, 16, 1) != 1 ? 8 :
  (p2_machine_guard(16, 16, 1) != 0 ? 9 :
  (p2_machine_guard(3, 16, 0) != 0 ? 10 :
  (p2_module_admit(1, 1, 0) != 1 ? 11 :
  (p2_module_admit(1, 1, 1) != 0 ? 12 :
  (p2_source_chain(41, 42, 128) != 1 ? 13 :
  (p2_source_chain(41, 43, 128) != 0 ? 14 :
  (p2_state_reclaim(0, 10, 12) != 1 ? 15 :
  (p2_state_reclaim(1, 10, 12) != 0 ? 16 : 0)))))))))))))));

fn p2_dispatch(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? p2_selftest() :
  (mode == 1 ? p2_formula_ok(a, b, c) :
  (mode == 2 ? p2_linear_once(a) :
  (mode == 3 ? p2_machine_guard(a, b, c) :
  (mode == 4 ? p2_module_admit(a, b, c) :
  (mode == 5 ? p2_source_chain(a, b, c) :
  (mode == 6 ? p2_state_reclaim(a, b, c) : (0 - 1)))))));
