// Pure-GS zero-libc port of src/mcp-stdio.mjs verifyPhysicalObservation guards (W60).
// Mirrors lines 1804-1823 (trace/state/observation count & mismatch admission).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: trace_len_match(exp_len, act_len) -> 1 match, 0 mismatch
//   mode=2: state_size_match(exp_size, act_size, missing_keys) -> 1 match, 0 mismatch
//   mode=3: observation_pair_count(state_size, trace_len) -> 1 + state_size + trace_len or -1
//   mode=4: poly_mismatch_flag(exp_poly, act_poly) -> 0 equal, 1 mismatch
//   mode=5: obs_admit(trace_ok, state_ok, poly_mismatches) -> 1 verified, 0 reject

fn trace_len_match(exp_len:int, act_len:int) -> int =
  (exp_len >= 0 && exp_len == act_len) ? 1 : 0;

fn state_size_match(exp_size:int, act_size:int, missing_keys:int) -> int =
  (exp_size >= 0 && exp_size == act_size && missing_keys == 0) ? 1 : 0;

fn observation_pair_count(state_size:int, trace_len:int) -> int =
  (state_size < 0 || trace_len < 0) ? -1 : (1 + state_size + trace_len);

fn poly_mismatch_flag(exp_poly:int, act_poly:int) -> int =
  exp_poly == act_poly ? 0 : 1;

fn obs_admit(trace_ok:int, state_ok:int, poly_mismatches:int) -> int =
  (trace_ok != 0 && state_ok != 0 && poly_mismatches == 0) ? 1 : 0;

fn selftest() -> int =
  trace_len_match(4, 4) != 1 ? 1 :
  (trace_len_match(4, 3) != 0 ? 2 :
  (state_size_match(5, 5, 0) != 1 ? 3 :
  (state_size_match(5, 5, 1) != 0 ? 4 :
  (state_size_match(5, 4, 0) != 0 ? 5 :
  (observation_pair_count(3, 4) != 8 ? 6 :
  (observation_pair_count(0, 0) != 1 ? 7 :
  (poly_mismatch_flag(99, 99) != 0 ? 8 :
  (poly_mismatch_flag(99, 100) != 1 ? 9 :
  (obs_admit(1, 1, 0) != 1 ? 10 :
  (obs_admit(1, 1, 1) != 0 ? 11 :
  (obs_admit(0, 1, 0) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? trace_len_match(a, b) :
  (mode == 2 ? state_size_match(a, b, c) :
  (mode == 3 ? observation_pair_count(a, b) :
  (mode == 4 ? poly_mismatch_flag(a, b) :
  (mode == 5 ? obs_admit(a, b, c) : -99)))));
