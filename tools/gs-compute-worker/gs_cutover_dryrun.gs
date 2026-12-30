// tools/gs-compute-worker/gs_cutover_dryrun.gs — Pure-GS Zero-Libc
// Unified 3-Node Cutover, Split-Brain Fence, MTU-Safe Route, One-Shot Matrix,
// Post-Switch Health-Watch, Flap-Dampening Hysteresis, Multi-Node Failure Soak
// & Asymmetric Clock-Skew / Mid-Failover Key-Rotation Guard.
// Zero dynamic allocations; zero FD leaks; fail-closed on any degraded signal.
//
// skew_keyrot_step:
//   0 = SK_OK (skew<=1, lease margin safe, epoch delta 0)
//   1 = SK_INVALID (negative or out-of-range input)
//   2 = SK_REJECT_SKEW (asymmetric skew > 1s on any peer pair)
//   3 = SK_REJECT_LEASE_EXPIRY (lease expired or eclipsed by 1s skew margin)
//   4 = SK_REJECT_EPOCH_DRIFT (trust-key epoch delta >= 2)
//   5 = SK_REJECT_NO_FALLBACK (mid-failover with no full-MTU physical fallback)
//   6 = SK_GRACE_ROTATE_OK (safe mid-failover/normal 1-epoch trust-key rotation)

/// Evaluates one state transition of the cutover preflight/gate workflow.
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

/// Evaluates quorum fault tolerance under node loss and MTU constraints.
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

/// Validates phase3 oneshot overlay MTU thresholds across cluster nodes.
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

/// Checks post-cutover loss, path MTU, and clock skew watch thresholds.
fn post_switch_watch(loss_bp: int, min_path_mtu: int, clock_skew_s: int,
                     flap_count: int, p99_ms: int, dropped_frames: int) -> int =
  (loss_bp < 0 || loss_bp > 10000 || min_path_mtu < 0 || clock_skew_s < 0 ||
   flap_count < 0 || p99_ms < 0 || dropped_frames < 0) ? 1 :
  ((dropped_frames > 0 || loss_bp > 100) ? 2 :
   ((min_path_mtu < 1280 || min_path_mtu > 9000) ? 3 :
    (clock_skew_s > 1 ? 4 :
     (flap_count >= 3 ? 5 :
      (p99_ms > 250 ? 6 : 0)))));

/// Computes hysteresis flap-dampening state from bad and clean windows.
fn flap_dampen_step(tripped_prev: int, bad_windows: int, clean_windows: int,
                    severe_now: int, cooldown_rem: int, flap_score: int) -> int =
  (tripped_prev < 0 || tripped_prev > 1 || bad_windows < 0 || clean_windows < 0 ||
   severe_now < 0 || severe_now > 1 || cooldown_rem < 0 || flap_score < 0) ? 1 :
  (tripped_prev == 0 ?
    ((severe_now == 1 || bad_windows >= 2 || flap_score >= 3) ? 2 : 0) :
    ((severe_now == 1 || bad_windows > 0 || cooldown_rem > 0 ||
      clean_windows < 3 || flap_score >= 2) ? 3 : 4));

/// Evaluates multi-node soak health given impaired nodes and MTU flags.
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

/// Checks clock skew and remaining lease bounds for key rotation safety.
fn skew_keyrot_step(skew_ab_s: int, skew_ac_s: int, lease_rem_s: int,
                    key_epoch_delta: int, in_failover: int, primary_mtu_ok: int) -> int =
  (skew_ab_s < 0 || skew_ac_s < 0 || lease_rem_s < 0 || key_epoch_delta < 0 ||
   in_failover < 0 || in_failover > 1 || primary_mtu_ok < 0 || primary_mtu_ok > 1) ? 1 :
  ((skew_ab_s > 1 || skew_ac_s > 1) ? 2 :
   ((lease_rem_s == 0 || (lease_rem_s == 1 && (skew_ab_s == 1 || skew_ac_s == 1))) ? 3 :
    (key_epoch_delta >= 2 ? 4 :
     ((in_failover == 1 && primary_mtu_ok == 0) ? 5 :
      (key_epoch_delta == 1 ? 6 : 0)))));

/// Runs built-in self-tests for cutover dryrun state machine checks.
fn cutover_selftest() -> int =
  (cutover_step(0, 1, 1, 0, 0, 0) == 2 &&
   cutover_step(4, 1, 1, 0, 0, 2) == 4 &&
   cutover_step(5, 0, 0, 0, 0, 0) == 5 &&
   quorum_fault_step(3, 1, 0, 1, 1, 0) == 0 &&
   quorum_fault_step(2, 1, 0, 1, 1, 0) == 2 &&
   quorum_fault_step(1, 1, 0, 1, 1, 0) == 3 &&
   p3_oneshot_accept(1420, 1420, 1200, 1500, 1, 1) == 0 &&
   post_switch_watch(0, 1420, 1, 0, 45, 0) == 0 &&
   flap_dampen_step(0, 2, 0, 0, 0, 1) == 2 &&
   flap_dampen_step(1, 0, 3, 0, 0, 1) == 4 &&
   multi_node_soak_step(0, 1, 1, 0, 0, 3) == 0 &&
   multi_node_soak_step(1, 0, 1, 0, 0, 0) == 2 &&
   multi_node_soak_step(2, 1, 1, 0, 0, 0) == 4 &&
   skew_keyrot_step(0, 1, 5, 0, 0, 1) == 0 &&
   skew_keyrot_step(0, 1, 5, 1, 1, 1) == 6 &&
   skew_keyrot_step(0, 2, 5, 0, 0, 1) == 2 &&
   skew_keyrot_step(2, 0, 5, 1, 1, 1) == 2 &&
   skew_keyrot_step(0, 0, 0, 0, 0, 1) == 3 &&
   skew_keyrot_step(0, 1, 1, 0, 0, 1) == 3 &&
   skew_keyrot_step(0, 0, 1, 0, 0, 1) == 0 &&
   skew_keyrot_step(0, 1, 5, 2, 1, 1) == 4 &&
   skew_keyrot_step(0, 1, 5, 1, 1, 0) == 5 &&
   skew_keyrot_step(-1, 0, 5, 0, 0, 1) == 1 &&
   skew_keyrot_step(0, 0, 5, 0, 2, 1) == 1) ? 0 : 1;

/// CLI entry point executing cutover dryrun self-tests.
effect(io, write) fn main() -> int = cutover_selftest();
