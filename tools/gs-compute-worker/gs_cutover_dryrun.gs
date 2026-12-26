// tools/gs-compute-worker/gs_cutover_dryrun.gs — Pure-GS Zero-Libc
// Unified 3-Node Cutover, Split-Brain Fence, MTU-Safe Route & One-Shot Acceptance Matrix.
// Consolidates cutover/rollback, single-node loss, minority-partition split-brain
// fencing, stale-epoch/lease refusal, narrow-MTU fallback guard, and clean rejoin
// into one deterministic zero-allocation acceptance pass across de3/de2-netcup/ru-spaceweb.
//
// cutover_step: 0=HOLD_LOCAL, 1=INVALID, 2=ADVANCE, 3=ROLLBACK_TRIGGER, 4=FULL_MESH_LIVE, 5=ROLLBACK_COMPLETE
// quorum_fault_step: 0=QUORUM_OK, 1=INVALID, 2=DEGRADED_MAJORITY, 3=SPLITBRAIN_FENCE,
//                    4=REJECT_STALE_EPOCH, 5=REJECT_NARROW_MTU, 6=ROLLBACK_DROP, 7=REJOIN_HOLD
// p3_oneshot_accept: 0=ACCEPT_OK, 1=INVALID, 2=REJECT_PIN, 3=REJECT_SKEW, 4=REJECT_MTU, 5=REJECT_MATRIX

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

fn p3_oneshot_accept(de3_ov_mtu: int, de2_ov_mtu: int, ru_ov_mtu: int,
                     primary_mtu: int, clock_skew_s: int, pin_ok: int) -> int =
  (de3_ov_mtu < 0 || de2_ov_mtu < 0 || ru_ov_mtu < 0 || primary_mtu < 0 ||
   pin_ok < 0 || pin_ok > 1) ? 1 :
  (pin_ok != 1 ? 2 :
   ((clock_skew_s < 0 || clock_skew_s > 1) ? 3 :
    ((primary_mtu < 1280 || primary_mtu > 9000 ||
      de3_ov_mtu < 1280 || de2_ov_mtu < 1280 || ru_ov_mtu > 9000) ? 4 :
     ((cutover_step(0, 1, 1, 0, 0, 0) == 2 &&
       cutover_step(4, 1, 1, 0, 0, 2) == 4 &&
       cutover_step(2, 1, 1, 1, 0, 1) == 3 &&
       cutover_step(5, 0, 0, 0, 0, 0) == 5 &&
       quorum_fault_step(3, 1, 0, 1, 1, 0) == 0 &&
       quorum_fault_step(2, 1, 0, 1, 1, 0) == 2 &&
       quorum_fault_step(1, 1, 0, 1, 1, 0) == 3 &&
       quorum_fault_step(3, 0, 0, 1, 1, 0) == 4 &&
       quorum_fault_step(3, 1, 0, 0, 1, 0) == 4 &&
       quorum_fault_step(3, 1, 1, 1, 1, 0) == 5 &&
       quorum_fault_step(3, 1, 0, 1, 1, 1) == 6 &&
       quorum_fault_step(3, 1, 0, 1, 0, 0) == 7) ? 0 : 5))));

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
   quorum_fault_step(3, 1, 0, 1, 1, -1) == 1 &&
   p3_oneshot_accept(1420, 1420, 1200, 1500, 1, 1) == 0 &&
   p3_oneshot_accept(1420, 1420, 1420, 1500, 0, 1) == 0 &&
   p3_oneshot_accept(1420, 1420, 1200, 1500, 1, 0) == 2 &&
   p3_oneshot_accept(1420, 1420, 1200, 1500, 2, 1) == 3 &&
   p3_oneshot_accept(1420, 1420, 1200, 1200, 0, 1) == 4 &&
   p3_oneshot_accept(1200, 1420, 1200, 1500, 0, 1) == 4 &&
   p3_oneshot_accept(-1, 1420, 1200, 1500, 0, 1) == 1) ? 0 : 1;

fn main() -> int = cutover_selftest();
