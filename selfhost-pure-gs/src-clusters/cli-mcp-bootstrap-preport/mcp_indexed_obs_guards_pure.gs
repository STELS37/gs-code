// Pure-GS zero-libc port of src/mcp-stdio.mjs verifyIndexedPhysicalObservation guards (W62).
// Mirrors lines 1966-1980.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: writes_match(is_array, exp_len, act_len, addr_mismatch) -> 1 ok, 0 mismatch
//   mode=2: trace_match(exp_len, act_len, op_or_addr_mismatch) -> 1 ok, 0 mismatch
//   mode=3: obs_pairs_total(writes_len, trace_len) -> 1 + writes_len + trace_len or -1
//   mode=4: max_symbolic_atoms(exp_atoms, act_atoms) -> max or -1
//   mode=5: indexed_obs_admit(writes_ok, trace_ok, pair_mismatches) -> 1 verified, 0 reject

fn writes_match(is_array:int, exp_len:int, act_len:int, addr_mm:int) -> int =
  (is_array != 0 && exp_len >= 0 && exp_len == act_len && addr_mm == 0) ? 1 : 0;

fn trace_match(exp_len:int, act_len:int, op_mm:int) -> int =
  (exp_len >= 0 && exp_len == act_len && op_mm == 0) ? 1 : 0;

fn obs_pairs_total(writes_len:int, trace_len:int) -> int =
  (writes_len < 0 || trace_len < 0) ? -1 : (1 + writes_len + trace_len);

fn max_symbolic_atoms(exp_atoms:int, act_atoms:int) -> int =
  (exp_atoms < 0 || act_atoms < 0) ? -1 : (exp_atoms >= act_atoms ? exp_atoms : act_atoms);

fn indexed_obs_admit(writes_ok:int, trace_ok:int, pair_mm:int) -> int =
  (writes_ok != 0 && trace_ok != 0 && pair_mm == 0) ? 1 : 0;

fn selftest() -> int =
  writes_match(1, 3, 3, 0) != 1 ? 1 :
  (writes_match(0, 3, 3, 0) != 0 ? 2 :
  (writes_match(1, 3, 2, 0) != 0 ? 3 :
  (writes_match(1, 3, 3, 1) != 0 ? 4 :
  (trace_match(4, 4, 0) != 1 ? 5 :
  (trace_match(4, 4, 1) != 0 ? 6 :
  (obs_pairs_total(3, 4) != 8 ? 7 :
  (obs_pairs_total(0, 0) != 1 ? 8 :
  (max_symbolic_atoms(12, 18) != 18 ? 9 :
  (max_symbolic_atoms(25, 18) != 25 ? 10 :
  (indexed_obs_admit(1, 1, 0) != 1 ? 11 :
  (indexed_obs_admit(1, 1, 1) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? writes_match(a, b, c, d) :
  (mode == 2 ? trace_match(a, b, c) :
  (mode == 3 ? obs_pairs_total(a, b) :
  (mode == 4 ? max_symbolic_atoms(a, b) :
  (mode == 5 ? indexed_obs_admit(a, b, c) : -99)))));
