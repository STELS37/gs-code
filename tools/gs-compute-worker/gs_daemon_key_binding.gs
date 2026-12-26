// tools/gs-compute-worker/gs_daemon_key_binding.gs — Pure-GS Zero-Libc
// Resident Daemon Loop Binding for Mesh Session-Key Rotation, Peer Revocation,
// Clean Re-Handshake & Continuous Bounded Ring-Buffer Telemetry.
// Zero dynamic allocations; fail-closed on invalid, revoked, old-key, or replayed frames.
//
// dk_step op_code:
//   0 = OP_VERIFY_FRAME (epoch_state: 0=active, 1=prev, 2=expired, 3=future; frame_seq_ok: 0=replay, 1=ok)
//   1 = OP_ROTATE_EPOCH (in_flight_or_ack: 0=clean/drained, 1=in_flight/acked; grace_active: 0/1)
//   2 = OP_REHANDSHAKE (epoch_state: 0=healthy, 1=timeout, 2=restart; frame_seq_ok: 0=bad_pin_mac, 1=ok)
//   3 = OP_TELEM_SNAPSHOT (returns 0 on valid snapshot read)
//
// dk_step return codes:
//   0 = DK_OK
//   1 = DK_INVALID
//   2 = DK_REVOKED_FAILOVER (immediate fail-closed + revoke telemetry event)
//   3 = DK_OLD_OR_REJECT (expired/future key, replay, or bad pin/MAC + reject telemetry event)
//   4 = DK_ROTATE_GRACE (advance epoch with zero-drop grace window + rotation telemetry event)
//   5 = DK_ROTATE_CLOSE_OR_CLEAN (close grace after drain or clean rotate + rotation telemetry event)
//   6 = DK_REHANDSHAKE_RECOVERY (clean re-handshake recovery + recovery telemetry event)

fn dk_step(op_code: int, peer_revoked: int, epoch_state: int,
           grace_active: int, in_flight_or_ack: int, frame_seq_ok: int) -> int =
  (op_code < 0 || op_code > 3 || peer_revoked < 0 || peer_revoked > 1 ||
   epoch_state < 0 || epoch_state > 3 || grace_active < 0 || grace_active > 1 ||
   in_flight_or_ack < 0 || in_flight_or_ack > 1 || frame_seq_ok < 0 || frame_seq_ok > 1) ? 1 :
  (op_code == 3 ? 0 :
   (peer_revoked == 1 ? 2 :
    (op_code == 0 ?
      ((epoch_state == 2 || epoch_state == 3) ? 3 :
       (epoch_state == 1 ?
         ((grace_active == 1 && frame_seq_ok == 1) ? 0 : 3) :
         (frame_seq_ok == 1 ? 0 : 3))) :
     (op_code == 1 ?
       (grace_active == 1 ?
         (in_flight_or_ack == 1 ? 5 : 0) :
         (in_flight_or_ack == 1 ? 4 : 5)) :
       (frame_seq_ok != 1 ? 3 :
        (epoch_state == 0 ? 0 : 6))))));

fn dk_telem_bucket(event_code: int, rot_cnt: int, rev_cnt: int,
                   rej_cnt: int, rec_lat_us: int, ring_idx: int) -> int =
  (event_code < 0 || event_code > 4 || rot_cnt < 0 || rev_cnt < 0 ||
   rej_cnt < 0 || rec_lat_us < 0 || ring_idx < 0 || ring_idx > 63) ? 9 :
  (event_code == 0 ? ring_idx :
   (event_code == 1 ? (100 + ring_idx) :
    (event_code == 2 ? (200 + ring_idx) :
     (event_code == 3 ? (300 + ring_idx) :
      (400 + ring_idx)))));

fn dk_latency_sla(rec_lat_us: int, p95_budget_us: int, rev_cnt: int,
                  rej_cnt: int, rot_cnt: int, dropped_frames: int) -> int =
  (rec_lat_us < 0 || p95_budget_us < 1 || rev_cnt < 0 ||
   rej_cnt < 0 || rot_cnt < 0 || dropped_frames < 0) ? 1 :
  (dropped_frames > 0 ? 2 :
   (rec_lat_us > p95_budget_us ? 3 :
    (rev_cnt > 0 ? 4 : 0)));

fn dk_selftest() -> int =
  (dk_step(0, 0, 0, 0, 0, 1) == 0 &&
   dk_step(0, 0, 1, 1, 0, 1) == 0 &&
   dk_step(0, 0, 1, 0, 0, 1) == 3 &&
   dk_step(0, 0, 2, 1, 0, 1) == 3 &&
   dk_step(0, 0, 3, 1, 0, 1) == 3 &&
   dk_step(0, 0, 0, 0, 0, 0) == 3 &&
   dk_step(0, 1, 0, 0, 0, 1) == 2 &&
   dk_step(1, 0, 0, 0, 1, 1) == 4 &&
   dk_step(1, 0, 0, 0, 0, 1) == 5 &&
   dk_step(1, 0, 0, 1, 1, 1) == 5 &&
   dk_step(1, 0, 0, 1, 0, 1) == 0 &&
   dk_step(1, 1, 0, 0, 0, 1) == 2 &&
   dk_step(2, 0, 1, 0, 0, 1) == 6 &&
   dk_step(2, 0, 2, 0, 0, 1) == 6 &&
   dk_step(2, 0, 0, 0, 0, 1) == 0 &&
   dk_step(2, 0, 1, 0, 0, 0) == 3 &&
   dk_step(2, 1, 1, 0, 0, 1) == 2 &&
   dk_step(3, 0, 0, 0, 0, 0) == 0 &&
   dk_telem_bucket(1, 1, 0, 0, 0, 5) == 105 &&
   dk_telem_bucket(2, 1, 1, 0, 0, 63) == 263 &&
   dk_telem_bucket(4, 1, 1, 1, 320, 0) == 400 &&
   dk_latency_sla(320, 1000, 0, 0, 2, 0) == 0 &&
   dk_latency_sla(320, 1000, 1, 1, 2, 0) == 4 &&
   dk_latency_sla(1500, 1000, 0, 0, 2, 0) == 3 &&
   dk_latency_sla(320, 1000, 0, 0, 2, 1) == 2) ? 0 : 1;

fn main() -> int = dk_selftest();
