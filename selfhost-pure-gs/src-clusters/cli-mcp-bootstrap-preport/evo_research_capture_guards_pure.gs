// Pure-GS zero-libc port of src/evolution.mjs createNativeResearchCapture guards (W65).
// Mirrors lines 1937-1958.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: sink_valid(has_record_friction, has_research) -> 1 valid, 0 reject
//   mode=2: emit_outcome(already_seen, inserted, threw_error) -> 1 recorded, 2 reused, 3 error
//   mode=3: next_observed(obs) -> obs + 1 or -1
//   mode=4: stats_balance_ok(observed, recorded, reused, errors) -> 1 balanced, 0 mismatch
//   mode=5: case_key_kind(goals_present, has_candidate) -> 1 task, 2 candidate, 3 baseline

fn sink_valid(has_rf:int, has_res:int) -> int =
  (has_rf != 0 && has_res != 0) ? 1 : 0;

fn emit_outcome(already_seen:int, inserted:int, threw_err:int) -> int =
  threw_err != 0 ? 3 :
  (already_seen != 0 ? 2 :
  (inserted != 0 ? 1 : 2));

fn next_observed(obs:int) -> int = obs < 0 ? -1 : (obs + 1);

fn stats_balance_ok(obs:int, rec:int, reused:int, errs:int) -> int =
  (obs >= 0 && rec >= 0 && reused >= 0 && errs >= 0 && obs == rec + reused + errs) ? 1 : 0;

fn case_key_kind(goals_present:int, has_cand:int) -> int =
  goals_present != 0 ? 1 : (has_cand != 0 ? 2 : 3);

fn selftest() -> int =
  sink_valid(1, 1) != 1 ? 1 :
  (sink_valid(1, 0) != 0 ? 2 :
  (sink_valid(0, 1) != 0 ? 3 :
  (emit_outcome(0, 1, 0) != 1 ? 4 :
  (emit_outcome(1, 1, 0) != 2 ? 5 :
  (emit_outcome(0, 0, 0) != 2 ? 6 :
  (emit_outcome(0, 1, 1) != 3 ? 7 :
  (next_observed(4) != 5 ? 8 :
  (stats_balance_ok(10, 4, 5, 1) != 1 ? 9 :
  (stats_balance_ok(10, 4, 4, 1) != 0 ? 10 :
  (case_key_kind(1, 1) != 1 ? 11 :
  (case_key_kind(0, 0) != 3 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? sink_valid(a, b) :
  (mode == 2 ? emit_outcome(a, b, c) :
  (mode == 3 ? next_observed(a) :
  (mode == 4 ? stats_balance_ok(a, b, c, d) :
  (mode == 5 ? case_key_kind(a, b) : -99)))));
