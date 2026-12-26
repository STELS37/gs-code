// tools/gs-compute-worker/gs_cutover_dryrun.gs — Pure-GS Zero-Libc
// Unified 3-Node Cutover, Split-Brain Fence & Instant-Rollback Dry-Run Harness.
// Combines cross-node pre-flight probe + compute-plane acceptance gate across
// de3 (0) <-> de2-netcup (1) <-> ru-spaceweb (2) staged cutover, fault injection,
// single-node loss, minority-partition split-brain rejection, stale-epoch/lease
// refusal, narrow-MTU fallback guard, and clean full-quorum rejoin.
//
// stage:
//   0 = LOCAL_ONLY
//   1 = PREFLIGHT
//   2 = CANARY_DE2
//   3 = CANARY_RU
//   4 = FULL_MESH
//   5 = ROLLBACK
//
// cutover_step return codes:
//   0 = CO_HOLD_LOCAL
//   1 = CO_INVALID
//   2 = CO_ADVANCE
//   3 = CO_ROLLBACK_TRIGGER (instant fail-closed rollback on fault/reject/drop)
//   4 = CO_FULL_MESH_LIVE
//   5 = CO_ROLLBACK_COMPLETE
//
// quorum_fault_step return codes:
//   0 = QF_QUORUM_OK (3/3 quorum healthy, full MTU, zero drops, valid epoch & lease)
//   1 = QF_INVALID (out-of-range input)
//   2 = QF_DEGRADED_MAJORITY (2/3 alive: single-node loss tolerated under majority quorum)
//   3 = QF_SPLITBRAIN_FENCE (<=1 alive: minority partition fenced fail-closed)
//   4 = QF_REJECT_STALE_EPOCH (stale epoch or invalid lease refused fail-closed)
//   5 = QF_REJECT_NARROW_MTU (narrow tunnel only with no full-MTU fallback)
//   6 = QF_ROLLBACK_DROP (dropped_frames > 0: instant rollback triggered)
//   7 = QF_REJOIN_HOLD (3/3 alive but rejoin state sync incomplete)

fn cutover_step(stage: int, pf_ok: int, gate_ok: int,
                fault_injected: int, dropped_frames: int, active_node: int) -> int =
  (stage < 0 || stage > 5 || pf_ok < 0 || pf_ok > 1 || gate_ok < 0 || gate_ok > 1 ||
   fault_injected < 0 || fault_injected > 1 || dropped_frames < 0 ||
   active_node < 0 || active_node > 2) ? 1 :
  (stage == 5 ?
    (dropped_frames == 0 ? 5 : 3) :
    ((dropped_frames > 0 || fault_injected == 1) ? 3 :
     (stage == 0 ?
       ((pf_ok == 1 && gate_ok == 1) ? 2 : 0) :
       ((pf_ok != 1 || gate_ok != 1) ? 3 :
        (stage == 4 ? 4 : 2)))));

fn quorum_fault_step(alive_nodes: int, epoch_ok: int, narrow_mtu_only: int,
                     lease_valid: int, rejoin_sync_ok: int, dropped_frames: int) -> int =
  (alive_nodes < 0 || alive_nodes > 3 || epoch_ok < 0 || epoch_ok > 1 ||
   narrow_mtu_only < 0 || narrow_mtu_only > 1 || lease_valid < 0 || lease_valid > 1 ||
   rejoin_sync_ok < 0 || rejoin_sync_ok > 1 || dropped_frames < 0) ? 1 :
  (dropped_frames > 0 ? 6 :
   ((epoch_ok != 1 || lease_valid != 1) ? 4 :
    (narrow_mtu_only == 1 ? 5 :
     (alive_nodes <= 1 ? 3 :
      (alive_nodes == 2 ? 2 :
       (rejoin_sync_ok == 1 ? 0 : 7))))));

fn cutover_selftest() -> int =
  (cutover_step(0, 1, 1, 0, 0, 0) == 2 &&
   cutover_step(0, 0, 1, 0, 0, 0) == 0 &&
   cutover_step(1, 1, 1, 0, 0, 0) == 2 &&
   cutover_step(2, 1, 1, 0, 0, 1) == 2 &&
   cutover_step(3, 1, 1, 0, 0, 2) == 2 &&
   cutover_step(4, 1, 1, 0, 0, 2) == 4 &&
   cutover_step(2, 1, 1, 1, 0, 1) == 3 &&
   cutover_step(3, 0, 1, 0, 0, 2) == 3 &&
   cutover_step(4, 1, 0, 0, 0, 2) == 3 &&
   cutover_step(3, 1, 1, 0, 1, 2) == 3 &&
   cutover_step(5, 0, 0, 0, 0, 0) == 5 &&
   cutover_step(5, 0, 0, 0, 1, 0) == 3 &&
   cutover_step(6, 1, 1, 0, 0, 0) == 1 &&
   quorum_fault_step(3, 1, 0, 1, 1, 0) == 0 &&
   quorum_fault_step(2, 1, 0, 1, 1, 0) == 2 &&
   quorum_fault_step(1, 1, 0, 1, 1, 0) == 3 &&
   quorum_fault_step(0, 1, 0, 1, 1, 0) == 3 &&
   quorum_fault_step(3, 0, 0, 1, 1, 0) == 4 &&
   quorum_fault_step(3, 1, 0, 0, 1, 0) == 4 &&
   quorum_fault_step(3, 1, 1, 1, 1, 0) == 5 &&
   quorum_fault_step(3, 1, 0, 1, 1, 1) == 6 &&
   quorum_fault_step(3, 1, 0, 1, 0, 0) == 7 &&
   quorum_fault_step(4, 1, 0, 1, 1, 0) == 1 &&
   quorum_fault_step(3, 1, 0, 1, 1, -1) == 1) ? 0 : 1;

fn main() -> int = cutover_selftest();
