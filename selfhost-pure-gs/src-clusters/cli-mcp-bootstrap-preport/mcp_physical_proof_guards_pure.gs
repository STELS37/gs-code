// Pure-GS zero-libc port of src/mcp-stdio.mjs verifyPhysicalObservation guards (W72).
// Mirrors lines 1795-1810.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: uses_indexed_proof(has_param_limits) -> 1 indexed, 0 direct
//   mode=2: trace_len_match(actual_len, expected_len) -> 1 match, 0 mismatch
//   mode=3: trace_entry_match(act_op, exp_op, act_addr, exp_addr) -> 1 match, 0 mismatch
//   mode=4: state_size_match(actual_size, expected_size) -> 1 match, 0 mismatch
//   mode=5: state_coverage_ok(actual_size, expected_size, missing_keys) -> 1 ok, 0 mismatch
//   mode=6: observation_mode(has_limits, trace_ok, cov_ok) -> 0 ok, 1 indexed, 2 trace-err, 3 cov-err

fn uses_indexed_proof(has_param_limits:int) -> int =
  has_param_limits != 0 ? 1 : 0;

fn trace_len_match(actual_len:int, expected_len:int) -> int =
  (actual_len >= 0 && actual_len == expected_len) ? 1 : 0;

fn trace_entry_match(act_op:int, exp_op:int, act_addr:int, exp_addr:int) -> int =
  (act_op == exp_op && act_addr == exp_addr) ? 1 : 0;

fn state_size_match(actual_size:int, expected_size:int) -> int =
  (actual_size >= 0 && actual_size == expected_size) ? 1 : 0;

fn state_coverage_ok(actual_size:int, expected_size:int, missing_keys:int) -> int =
  (state_size_match(actual_size, expected_size) != 0 && missing_keys == 0) ? 1 : 0;

fn observation_mode(has_limits:int, trace_ok:int, cov_ok:int) -> int =
  has_limits != 0 ? 1 :
  (trace_ok == 0 ? 2 :
  (cov_ok == 0 ? 3 : 0));

fn selftest() -> int =
  uses_indexed_proof(1) != 1 ? 1 :
  (uses_indexed_proof(0) != 0 ? 2 :
  (trace_len_match(4, 4) != 1 ? 3 :
  (trace_len_match(4, 3) != 0 ? 4 :
  (trace_entry_match(1, 1, 256, 256) != 1 ? 5 :
  (trace_entry_match(1, 2, 256, 256) != 0 ? 6 :
  (trace_entry_match(1, 1, 256, 260) != 0 ? 7 :
  (state_size_match(3, 3) != 1 ? 8 :
  (state_coverage_ok(3, 3, 0) != 1 ? 9 :
  (state_coverage_ok(3, 3, 1) != 0 ? 10 :
  (observation_mode(1, 0, 0) != 1 ? 11 :
  (observation_mode(0, 1, 1) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? uses_indexed_proof(a) :
  (mode == 2 ? trace_len_match(a, b) :
  (mode == 3 ? trace_entry_match(a, b, c, d) :
  (mode == 4 ? state_size_match(a, b) :
  (mode == 5 ? state_coverage_ok(a, b, c) :
  (mode == 6 ? observation_mode(a, b, c) : -99))))));
