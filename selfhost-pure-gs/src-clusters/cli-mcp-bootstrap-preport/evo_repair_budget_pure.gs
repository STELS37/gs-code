// Pure-GS zero-libc port of src/evolution.mjs repair budget validator & signal-driven escalation (W50).
// Mirrors normalizeRepairBudget (lines 78-86), trialDoubled (87), and trialBudgets (88-105).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: repair_budget_valid(max_cand, max_sites, max_iter, max_topo, has_constr, constr_sites) -> 1 ok, 0 reject
//   mode=2: next_max_candidates(signal_code, max_cand) -> escalated candidates or -1 fail-closed
//     signal_code: 0=other/default, 1=topology-budget, 2=candidate-budget, 3=space-miss/deferred
//   mode=3: next_max_sites(signal_code, max_sites) -> escalated sites or -1 fail-closed
//   mode=4: next_max_iterations(signal_code, max_iter) -> escalated iterations (cap 64) or -1 fail-closed
//   mode=5: next_max_topology_steps(signal_code, max_cand, max_topo) -> escalated topology steps or -1 fail-closed
//   mode=6: next_constructive_sites(has_constr, constr_sites, next_sites) -> effective constructive sites (-1 if unset)

fn max2(x:int, y:int) -> int = x >= y ? x : y;
fn min2(x:int, y:int) -> int = x <= y ? x : y;
fn capped_double(n:int) -> int = n > 1073741823 ? 2147483647 : n * 2;
fn valid_signal(code:int) -> int = (code >= 0 && code <= 3) ? 1 : 0;

fn repair_budget_valid(max_cand:int, max_sites:int, max_iter:int, max_topo:int, has_constr:int, constr_sites:int) -> int =
  (max_cand >= 1 && max_sites >= 1 && max_iter >= 1 && max_iter <= 64 && max_topo >= 1 &&
   (has_constr == 0 || constr_sites >= 1)) ? 1 : 0;

fn next_max_candidates(signal_code:int, max_cand:int) -> int =
  (valid_signal(signal_code) == 0 || max_cand < 1) ? -1 :
  (signal_code == 2 ? capped_double(max_cand) : max_cand);

fn next_max_sites(signal_code:int, max_sites:int) -> int =
  (valid_signal(signal_code) == 0 || max_sites < 1) ? -1 :
  (signal_code == 3 ? max_sites + 1 : (signal_code == 0 ? max2(max_sites, 2) : max_sites));

fn next_max_iterations(signal_code:int, max_iter:int) -> int =
  (valid_signal(signal_code) == 0 || max_iter < 1 || max_iter > 64) ? -1 :
  (signal_code == 0 ? min2(64, max_iter * 2) : max_iter);

fn next_max_topology_steps(signal_code:int, max_cand:int, max_topo:int) -> int =
  (valid_signal(signal_code) == 0 || max_cand < 1 || max_topo < 1) ? -1 :
  (signal_code == 1 ? max2(capped_double(max_topo), max_cand * 128) : max_topo);

fn next_constructive_sites(has_constr:int, constr_sites:int, next_sites:int) -> int =
  has_constr == 0 ? -1 :
  ((constr_sites < 1 || next_sites < 1) ? -2 : max2(constr_sites, next_sites));

fn selftest() -> int =
  repair_budget_valid(128, 1, 12, 16384, 0, 0) != 1 ? 1 :
  (repair_budget_valid(0, 1, 12, 16384, 0, 0) != 0 ? 2 :
  (repair_budget_valid(128, 1, 65, 16384, 0, 0) != 0 ? 3 :
  (repair_budget_valid(128, 1, 12, 16384, 1, 0) != 0 ? 4 :
  (repair_budget_valid(128, 1, 12, 16384, 1, 2) != 1 ? 5 :
  (next_max_candidates(2, 128) != 256 ? 6 :
  (next_max_candidates(1, 128) != 128 ? 7 :
  (next_max_candidates(9, 128) != -1 ? 8 :
  (next_max_sites(3, 2) != 3 ? 9 :
  (next_max_sites(0, 1) != 2 ? 10 :
  (next_max_sites(0, 4) != 4 ? 11 :
  (next_max_iterations(0, 12) != 24 ? 12 :
  (next_max_iterations(0, 40) != 64 ? 13 :
  (next_max_topology_steps(1, 128, 1000) != 16384 ? 14 :
  (next_constructive_sites(1, 2, 3) != 3 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? repair_budget_valid(a, b, c, d, e, f) :
  (mode == 2 ? next_max_candidates(a, b) :
  (mode == 3 ? next_max_sites(a, b) :
  (mode == 4 ? next_max_iterations(a, b) :
  (mode == 5 ? next_max_topology_steps(a, b, c) :
  (mode == 6 ? next_constructive_sites(a, b, c) : -99))))));
