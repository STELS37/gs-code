// tools/gs-compute-worker/gs_cutover_dryrun.gs — Pure-GS Zero-Libc
// Unified 3-Node Cutover & Instant-Rollback Dry-Run Harness.
// Combines cross-node pre-flight probe + compute-plane acceptance gate across
// de3 (0) <-> de2 (1) <-> ru-spaceweb (2) staged cutover, fault injection,
// and clean instant rollback to local de3 with zero dropped frames.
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
   cutover_step(6, 1, 1, 0, 0, 0) == 1) ? 0 : 1;

fn main() -> int = cutover_selftest();
