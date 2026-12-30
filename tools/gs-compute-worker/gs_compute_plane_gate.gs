// tools/gs-compute-worker/gs_compute_plane_gate.gs — Pure-GS Zero-Libc
// Unified Compute-Plane Acceptance Gate (Phase 3 Closure).
// Consolidates dispatcher, failover/circuit-breaker, mesh transport adapter,
// session-key lifecycle, replay protection, and telemetry/SLA invariants
// into one fail-closed gate ready for cross-node SSH/mTLS activation.
//
// cp_gate_check return codes:
//   0 = GATE_PASS (all 6 subsystems healthy & verified)
//   1 = GATE_INVALID (non-boolean input, fail-closed)
//   2 = GATE_FAIL_DISPATCH_OR_FAILOVER
//   3 = GATE_FAIL_MESH_OR_KEY
//   4 = GATE_FAIL_REPLAY
//   5 = GATE_FAIL_TELEM_SLA

/// Evaluate compute plane gate verdict from dispatch, failover, and mesh auth flags.
fn cp_gate_check(disp_ok: int, failover_ok: int, mesh_auth_ok: int,
                 key_epoch_ok: int, replay_ok: int, telem_sla_ok: int) -> int =
  (disp_ok < 0 || disp_ok > 1 || failover_ok < 0 || failover_ok > 1 ||
   mesh_auth_ok < 0 || mesh_auth_ok > 1 || key_epoch_ok < 0 || key_epoch_ok > 1 ||
   replay_ok < 0 || replay_ok > 1 || telem_sla_ok < 0 || telem_sla_ok > 1) ? 1 :
  ((disp_ok != 1 || failover_ok != 1) ? 2 :
   ((mesh_auth_ok != 1 || key_epoch_ok != 1) ? 3 :
    (replay_ok != 1 ? 4 :
     (telem_sla_ok != 1 ? 5 : 0))));

/// Run the built-in self-test for compute plane gate checks.
fn cp_gate_selftest() -> int =
  (cp_gate_check(1, 1, 1, 1, 1, 1) == 0 &&
   cp_gate_check(0, 1, 1, 1, 1, 1) == 2 &&
   cp_gate_check(1, 0, 1, 1, 1, 1) == 2 &&
   cp_gate_check(1, 1, 0, 1, 1, 1) == 3 &&
   cp_gate_check(1, 1, 1, 0, 1, 1) == 3 &&
   cp_gate_check(1, 1, 1, 1, 0, 1) == 4 &&
   cp_gate_check(1, 1, 1, 1, 1, 0) == 5 &&
   cp_gate_check(2, 1, 1, 1, 1, 1) == 1 &&
   cp_gate_check(1, 1, 1, 1, 1, -1) == 1) ? 0 : 1;

/// Entry point returning the compute plane gate self-test verdict.
effect(pure) fn main() -> int = cp_gate_selftest();
