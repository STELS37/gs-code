import "scripts/pure-gs/gs_retired_wrappers_gate.gs"
import "benchmarks/agentic-arena/gs_arena_1000_integrity_gate.gs"
import "std/service_core.gs"

// Standalone zero-libc pure-GS contract runner for pure library gates:
//   1. scripts/pure-gs/gs_retired_wrappers_gate.gs (4-int scalar ABI)
//   2. benchmarks/agentic-arena/gs_arena_1000_integrity_gate.gs (split 4+4 scalar ABI)
//   3. std/service_core.gs (frame envelope, bounds, integrity, backpressure)
//   4. std/service_core.gs (error taxonomy, retryability, severity, fail-closed, HTTP)
//   5. std/service_core.gs (FSM, frame ingest, net/http/kv/io routing, pipeline)
// (examples/pure-gs/examples_bench_master_gate.gs is verified live via Frame-ABI v1 in the catalog command.)
// Verifies 20 positive acceptance and fail-closed rejection checks.

/// Run read/write pure-library contract checks and return the verdict.
fn pr_rw() -> int =
  (gs_retired_wrappers_gate_eval(4, 8, 7, 0) != 0) ? 21 :
  (gs_retired_wrappers_gate_eval(4, 12, 7, 0) != 0) ? 22 :
  (gs_retired_wrappers_gate_eval(3, 8, 7, 0) != 11) ? 23 :
  (gs_retired_wrappers_gate_eval(4, 7, 7, 0) != 12) ? 24 :
  (gs_retired_wrappers_gate_eval(4, 8, 6, 0) != 13) ? 25 :
  (gs_retired_wrappers_gate_eval(4, 8, 7, 1) != 14) ? 26 : 0;

/// Run arena row-invariant checks and return the verdict.
fn pr_ar_rows() -> int =
  (solve_rows(1000, 1000, 0, 1) != 0) ? 31 :
  (solve_rows(1000, 1000, 0, 0) != 101) ? 32 :
  (solve_rows(999, 999, 0, 1) != 102) ? 33 :
  (solve_rows(1000, 999, 0, 1) != 103) ? 34 :
  (solve_rows(1000, 1000, 1, 1) != 104) ? 35 : 0;

/// Run arena coverage and receipt-invariant checks and return the verdict.
fn pr_ar_cov() -> int =
  (solve_cov(50, 50, 16, 200) != 0) ? 31 :
  (solve_cov(49, 50, 16, 200) != 105) ? 36 :
  (solve_cov(50, 50, 15, 200) != 106) ? 37 :
  (solve_cov(50, 50, 16, 199) != 107) ? 38 : 0;

/// Run arena pure-library contract checks and return the verdict.
fn pr_ar() -> int =
  let r1 = pr_ar_rows() in
  (r1 != 0) ? r1 : pr_ar_cov();

/// Run service pure-library contract checks and return the verdict.
fn pr_svc() -> int =
  (sfrm_selftest(0) != 0) ? 41 :
  (sfrm_check_envelope(123, 1, 1, 0) != 601) ? 42 :
  (serr_selftest(0) != 0) ? 43 :
  (serr_normalize(3, 406) != 999) ? 44 :
  (sdsp_selftest(0) != 0) ? 45 :
  (sdsp_fsm_transition(0, 6) != 702) ? 46 : 0;

/// Entry point executing the pure-library contract runner suite.
effect(pure) fn main() -> int =
  let c1 = pr_rw() in
  (c1 != 0) ? c1 :
  let c2 = pr_ar() in
  (c2 != 0) ? c2 : pr_svc();
