// tools/gs-compute-worker/gs_cutover_dryrun.gs — Pure-GS Zero-Libc
// Unified 3-Node Cutover, Split-Brain Fence, MTU-Safe Route, One-Shot Matrix,
// Post-Switch Health-Watch, Flap-Dampening Hysteresis & Multi-Node Failure Soak.
// Zero dynamic allocations; zero FD leaks; fail-closed on any degraded signal.
//
// multi_node_soak_step:
//   0 = SOAK_FULL_OK (0 impaired, full MTU, no asym partition, rejoin clean)
//   1 = SOAK_INVALID (out-of-range input)
//   2 = SOAK_FALLBACK_PRIMARY (overlay MTU regressed; auto-routed via full-MTU primary NIC)
//   3 = SOAK_DEGRADED_MAJORITY (1 impaired node; 2/3 majority quorum preserved)
//   4 = SOAK_FENCE_QUORUM (>=2 impaired or asymmetric partition; fail-closed fence)
//   5 = SOAK_REJECT_NO_MTU (both overlay and primary MTU unusable; fail-closed)
//   6 = SOAK_HOLD_COOLDOWN (healthy again, waiting for cooldown==0 && clean_windows>=3)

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

fn post_switch_watch(loss_bp: int, min_path_mtu: int, clock_skew_s: int,
                     flap_count: int, p99_ms: int, dropped_frames: int) -> int =
  (loss_bp < 0 || loss_bp > 10000 || min_path_mtu < 0 || clock_skew_s < 0 ||
   flap_count < 0 || p99_ms < 0 || dropped_frames < 0) ? 1 :
  ((dropped_frames > 0 || loss_bp > 100) ? 2 :
   ((min_path_mtu < 1280 || min_path_mtu > 9000) ? 3 :
    (clock_skew_s > 1 ? 4 :
     (flap_count >= 3 ? 5 :
      (p99_ms > 250 ? 6 : 0)))));

fn flap_dampen_step(tripped_prev: int, bad_windows: int, clean_windows: int,
                    severe_now: int, cooldown_rem: int, flap_score: int) -> int =
  (tripped_prev < 0 || tripped_prev > 1 || bad_windows < 0 || clean_windows < 0 ||
   severe_now < 0 || severe_now > 1 || cooldown_rem < 0 || flap_score < 0) ? 1 :
  (tripped_prev == 0 ?
    ((severe_now == 1 || bad_windows >= 2 || flap_score >= 3) ? 2 : 0) :
    ((severe_now == 1 || bad_windows > 0 || cooldown_rem > 0 ||
      clean_windows < 3 || flap_score >= 2) ? 3 : 4));

fn multi_node_soak_step(impaired_nodes: int, overlay_mtu_ok: int, primary_mtu_ok: int,
                        asym_partition: int, cooldown_rem: int, clean_windows: int) -> int =
  (impaired_nodes < 0 || impaired_nodes > 3 || overlay_mtu_ok < 0 || overlay_mtu_ok > 1 ||
   primary_mtu_ok < 0 || primary_mtu_ok > 1 || asym_partition < 0 || asym_partition > 1 ||
   cooldown_rem < 0 || clean_windows < 0) ? 1 :
  ((overlay_mtu_ok == 0 && primary_mtu_ok == 0) ? 5 :
   ((impaired_nodes >= 2 || asym_partition == 1) ? 4 :
    (impaired_nodes == 1 ?
      (overlay_mtu_ok == 0 ? 2 : 3) :
      ((cooldown_rem > 0 || clean_windows < 3) ? 6 :
       (overlay_mtu_ok == 0 ? 2 : 0)))));

fn cutover_selftest() -> int =
  (cutover_step(0, 1, 1, 0, 0, 0) == 2 &&
   cutover_step(4, 1, 1, 0, 0, 2) == 4 &&
   cutover_step(5, 0, 0, 0, 0, 0) == 5 &&
   quorum_fault_step(3, 1, 0, 1, 1, 0) == 0 &&
   quorum_fault_step(2, 1, 0, 1, 1, 0) == 2 &&
   quorum_fault_step(1, 1, 0, 1, 1, 0) == 3 &&
   p3_oneshot_accept(1420, 1420, 1200, 1500, 1, 1) == 0 &&
   post_switch_watch(0, 1420, 1, 0, 45, 0) == 0 &&
   post_switch_watch(0, 1200, 1, 0, 45, 0) == 3 &&
   flap_dampen_step(0, 1, 0, 0, 0, 1) == 0 &&
   flap_dampen_step(0, 2, 0, 0, 0, 1) == 2 &&
   flap_dampen_step(1, 0, 3, 0, 0, 1) == 4 &&
   multi_node_soak_step(0, 1, 1, 0, 0, 3) == 0 &&
   multi_node_soak_step(0, 0, 1, 0, 0, 3) == 2 &&
   multi_node_soak_step(1, 0, 1, 0, 0, 0) == 2 &&
   multi_node_soak_step(1, 1, 1, 0, 0, 0) == 3 &&
   multi_node_soak_step(2, 1, 1, 0, 0, 0) == 4 &&
   multi_node_soak_step(0, 1, 1, 1, 0, 3) == 4 &&
   multi_node_soak_step(0, 0, 0, 0, 0, 3) == 5 &&
   multi_node_soak_step(0, 1, 1, 0, 1, 3) == 6 &&
   multi_node_soak_step(0, 1, 1, 0, 0, 2) == 6 &&
   multi_node_soak_step(4, 1, 1, 0, 0, 3) == 1 &&
   multi_node_soak_step(0, 1, 1, 0, -1, 3) == 1) ? 0 : 1;

fn main() -> int = cutover_selftest();
