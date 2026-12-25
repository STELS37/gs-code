// Pure-GS zero-libc port of src/evolution.mjs nativeMeasurementDisagreements guards (W62).
// Mirrors lines 1660-1683.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: evaluator_match(report_eval, target_eval) -> 1 match, 0 skip
//   mode=2: receipts_consistent(known_len, any_mismatch) -> 1 consistent, 0 skip
//   mode=3: values_match(rep_base, rep_cand, act_base, act_cand) -> 1 equal, 0 differ
//   mode=4: emit_finding(eval_ok, is_det, cons_ok, val_match) -> 1 emit, 0 skip
//   mode=5: base_delta(rep_base, act_base) -> rep_base - act_base
//   mode=6: cand_delta(rep_cand, act_cand) -> rep_cand - act_cand

fn evaluator_match(rep_eval:int, target_eval:int) -> int =
  rep_eval == target_eval ? 1 : 0;

fn receipts_consistent(known_len:int, any_mismatch:int) -> int =
  (known_len > 0 && any_mismatch == 0) ? 1 : 0;

fn values_match(rep_base:int, rep_cand:int, act_base:int, act_cand:int) -> int =
  (rep_base == act_base && rep_cand == act_cand) ? 1 : 0;

fn emit_finding(eval_ok:int, is_det:int, cons_ok:int, val_match:int) -> int =
  (eval_ok != 0 && is_det != 0 && cons_ok != 0 && val_match == 0) ? 1 : 0;

fn base_delta(rep_base:int, act_base:int) -> int = rep_base - act_base;
fn cand_delta(rep_cand:int, act_cand:int) -> int = rep_cand - act_cand;

fn selftest() -> int =
  evaluator_match(7, 7) != 1 ? 1 :
  (evaluator_match(7, 8) != 0 ? 2 :
  (receipts_consistent(2, 0) != 1 ? 3 :
  (receipts_consistent(0, 0) != 0 ? 4 :
  (receipts_consistent(2, 1) != 0 ? 5 :
  (values_match(100, 90, 100, 90) != 1 ? 6 :
  (values_match(100, 90, 100, 91) != 0 ? 7 :
  (emit_finding(1, 1, 1, 0) != 1 ? 8 :
  (emit_finding(1, 1, 1, 1) != 0 ? 9 :
  (emit_finding(1, 0, 1, 0) != 0 ? 10 :
  (base_delta(120, 100) != 20 ? 11 :
  (cand_delta(85, 100) != -15 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? evaluator_match(a, b) :
  (mode == 2 ? receipts_consistent(a, b) :
  (mode == 3 ? values_match(a, b, c, d) :
  (mode == 4 ? emit_finding(a, b, c, d) :
  (mode == 5 ? base_delta(a, b) :
  (mode == 6 ? cand_delta(a, b) : -99))))));
