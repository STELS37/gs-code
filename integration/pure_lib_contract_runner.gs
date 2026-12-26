// Standalone zero-libc pure-GS contract runner for the pure library gates:
//   1. scripts/pure-gs/gs_retired_wrappers_gate.gs (4-int scalar ABI)
//   2. benchmarks/agentic-arena/gs_arena_1000_integrity_gate.gs (8-int scalar ABI)
// (examples/pure-gs/examples_bench_master_gate.gs is compile-verified DET=2/2 in the catalog command.)
// Verifies 14 positive acceptance and fail-closed rejection checks.

fn pr_rw() -> int =
  (gs_retired_wrappers_gate_eval(4, 8, 7, 0) != 0) ? 21 :
  (gs_retired_wrappers_gate_eval(4, 12, 7, 0) != 0) ? 22 :
  (gs_retired_wrappers_gate_eval(3, 8, 7, 0) != 11) ? 23 :
  (gs_retired_wrappers_gate_eval(4, 7, 7, 0) != 12) ? 24 :
  (gs_retired_wrappers_gate_eval(4, 8, 6, 0) != 13) ? 25 :
  (gs_retired_wrappers_gate_eval(4, 8, 7, 1) != 14) ? 26 : 0;

fn pr_ar() -> int =
  (solve(1000, 1000, 0, 1, 50, 50, 16, 200) != 0) ? 31 :
  (solve(1000, 1000, 0, 0, 50, 50, 16, 200) != 101) ? 32 :
  (solve(999, 999, 0, 1, 50, 50, 16, 200) != 102) ? 33 :
  (solve(1000, 999, 0, 1, 50, 50, 16, 200) != 103) ? 34 :
  (solve(1000, 1000, 1, 1, 50, 50, 16, 200) != 104) ? 35 :
  (solve(1000, 1000, 0, 1, 49, 50, 16, 200) != 105) ? 36 :
  (solve(1000, 1000, 0, 1, 50, 50, 15, 200) != 106) ? 37 :
  (solve(1000, 1000, 0, 1, 50, 50, 16, 199) != 107) ? 38 : 0;

fn main() -> int =
  let c1 = pr_rw() in
  (c1 != 0) ? c1 : pr_ar();
