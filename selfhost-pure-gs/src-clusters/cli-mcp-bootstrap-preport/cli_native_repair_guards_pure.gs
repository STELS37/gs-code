// Pure-GS zero-libc port of src/cli.mjs repairNativeSource admission & proof guards (W74).
// Mirrors lines 12731-12760.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: is_success_status(status_code) -> 1 (1=solution or 2=already-achieved), 0 other
//   mode=2: behavior_clean(unexpected, unresolved, added) -> 1 clean, 0 dirty
//   mode=3: witness_cap(total_unproven) -> clamped 0..4
//   mode=4: repair_admitted(status_code, contracts_ok, task_ok, has_preview, compat_break, unexp, unres) -> 1 ok, 0 reject
//   mode=5: proof_outcome_code(status_code, contracts_ok, task_ok, admitted) -> 0 verified, 1 non_succ, 2 contracts, 3 task, 4 behavior
//   mode=6: has_conflict_flag(conflict_present) -> 1 yes, 0 no

fn is_success_status(status_code:int) -> int =
  (status_code == 1 || status_code == 2) ? 1 : 0;

fn behavior_clean(unexpected:int, unresolved:int, added:int) -> int =
  (unexpected == 0 && unresolved == 0 && added == 0) ? 1 : 0;

fn witness_cap(total_unproven:int) -> int =
  total_unproven <= 0 ? 0 : (total_unproven >= 4 ? 4 : total_unproven);

fn repair_admitted(status_code:int, contracts_ok:int, task_ok:int, has_preview:int, compat_break:int, unexp:int, unres:int) -> int =
  (contracts_ok != 0 && task_ok != 0) ?
  (status_code == 2 ? 1 :
  ((status_code == 1 && has_preview != 0 && compat_break == 0 && unexp == 0 && unres == 0) ? 1 : 0)) : 0;

fn proof_outcome_code(status_code:int, contracts_ok:int, task_ok:int, admitted:int) -> int =
  is_success_status(status_code) == 0 ? 1 :
  (contracts_ok == 0 ? 2 :
  (task_ok == 0 ? 3 :
  (admitted == 0 ? 4 : 0)));

fn has_conflict_flag(conflict_present:int) -> int =
  conflict_present != 0 ? 1 : 0;

fn selftest() -> int =
  is_success_status(1) != 1 ? 1 :
  (is_success_status(2) != 1 ? 2 :
  (is_success_status(0) != 0 ? 3 :
  (behavior_clean(0, 0, 0) != 1 ? 4 :
  (behavior_clean(1, 0, 0) != 0 ? 5 :
  (witness_cap(0) != 0 ? 6 :
  (witness_cap(3) != 3 ? 7 :
  (witness_cap(9) != 4 ? 8 :
  (repair_admitted(2, 1, 1, 0, 0, 0, 0) != 1 ? 9 :
  (repair_admitted(1, 1, 1, 1, 0, 0, 0) != 1 ? 10 :
  (repair_admitted(1, 1, 1, 1, 1, 0, 0) != 0 ? 11 :
  (proof_outcome_code(1, 1, 1, 0) != 4 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? is_success_status(a) :
  (mode == 2 ? behavior_clean(a, b, c) :
  (mode == 3 ? witness_cap(a) :
  (mode == 4 ? repair_admitted(a, b, c, d, e, f, g) :
  (mode == 5 ? proof_outcome_code(a, b, c, d) :
  (mode == 6 ? has_conflict_flag(a) : -99))))));
