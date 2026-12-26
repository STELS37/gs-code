// tools/gs-compute-worker/gs_mesh_session_keys.gs — Pure-GS Zero-Libc
// Session-Key Rotation, Peer-Key Revocation & Clean Re-Handshake Lifecycle.
// Layers epoch-scoped session keys directly onto the authenticated framed
// mesh-transport adapter with zero dynamic allocations and fail-closed gates.
//
// epoch_state encoding (computed by caller against active_epoch):
//   0 = active epoch (key_epoch == active_epoch)
//   1 = previous epoch (key_epoch == active_epoch - 1, grace-eligible)
//   2 = expired old epoch (key_epoch <= active_epoch - 2, always rejected)
//   3 = future unnegotiated epoch (key_epoch > active_epoch, always rejected)
//
// sk_verify_frame return codes:
//   0 = SK_OK (non-revoked peer, active epoch or grace handoff, monotonic frame_seq)
//   1 = SK_REJECT_INVALID (negative / out-of-range inputs)
//   2 = SK_REJECT_REVOKED (compromised peer identity revoked, fail-closed)
//   3 = SK_REJECT_OLD_KEY (expired key epoch outside grace window, fail-closed)
//   4 = SK_REJECT_REPLAY (replayed / non-monotonic frame_seq, fail-closed)
//   5 = SK_REJECT_FUTURE_KEY (unnegotiated future key epoch, fail-closed)
//
// sk_rotate_epoch return codes:
//   0 = ROT_IDLE (keep current epoch / keep grace open while draining)
//   1 = ROT_INVALID
//   2 = ROT_REJECT_REVOKED (cannot rotate revoked peer, fail-closed)
//   3 = ROT_ADVANCE_WITH_GRACE (advance epoch with zero-drop grace window)
//   4 = ROT_ADVANCE_CLEAN (advance epoch immediately, no in-flight frames)
//   5 = ROT_CLOSE_GRACE (peer acked new epoch & drained, close grace window)
//
// sk_rehandshake return codes:
//   0 = HS_OK_KEEP (healthy session, no re-handshake needed)
//   1 = HS_INVALID
//   2 = HS_DENY_REVOKED (revoked peer cannot re-handshake, fail-closed)
//   3 = HS_DENY_AUTH_OR_PIN (unpinned or failed MAC, fail-closed)
//   4 = HS_REKEY_ADVANCE (post-timeout clean re-handshake, new epoch + seq reset)
//   5 = HS_REKEY_RESTART (post-restart clean re-handshake, replay window reset)

fn sk_verify_frame(peer_id: int, peer_revoked: int, epoch_state: int,
                   prev_epoch_grace: int, frame_seq: int, last_seq: int) -> int =
  (peer_id < 0 || peer_id > 2 || peer_revoked < 0 || peer_revoked > 1 ||
   epoch_state < 0 || epoch_state > 3 || prev_epoch_grace < 0 || prev_epoch_grace > 1 ||
   frame_seq < 0 || last_seq < 0) ? 1 :
  (peer_revoked == 1 ? 2 :
   (epoch_state == 3 ? 5 :
    (epoch_state == 2 ? 3 :
     (epoch_state == 1 ?
       (prev_epoch_grace == 1 ? (frame_seq <= last_seq ? 4 : 0) : 3) :
       (frame_seq <= last_seq ? 4 : 0)))));

fn sk_rotate_epoch(peer_revoked: int, active_epoch: int, in_flight_frames: int,
                   grace_active: int, peer_ack: int, force_rotate: int) -> int =
  (peer_revoked < 0 || peer_revoked > 1 || active_epoch < 1 || in_flight_frames < 0 ||
   grace_active < 0 || grace_active > 1 || peer_ack < 0 || peer_ack > 1 ||
   force_rotate < 0 || force_rotate > 1) ? 1 :
  (peer_revoked == 1 ? 2 :
   (grace_active == 1 ?
     ((in_flight_frames == 0 && peer_ack == 1) ? 5 : 0) :
     (force_rotate == 1 ?
       (in_flight_frames > 0 ? 3 : 4) : 0)));

fn sk_rehandshake(peer_revoked: int, peer_pin: int, mac_ok: int,
                  timeout_flag: int, restart_flag: int, prev_epoch: int) -> int =
  (peer_revoked < 0 || peer_revoked > 1 || peer_pin < 0 || peer_pin > 1 ||
   mac_ok < 0 || mac_ok > 1 || timeout_flag < 0 || timeout_flag > 1 ||
   restart_flag < 0 || restart_flag > 1 || prev_epoch < 0) ? 1 :
  (peer_revoked == 1 ? 2 :
   ((peer_pin != 1 || mac_ok != 1) ? 3 :
    (restart_flag == 1 ? 5 :
     (timeout_flag == 1 ? 4 : 0))));

fn sk_selftest() -> int =
  (sk_verify_frame(0, 0, 0, 0, 10, 9) == 0 &&
   sk_verify_frame(1, 0, 1, 1, 11, 10) == 0 &&
   sk_verify_frame(1, 0, 1, 0, 12, 11) == 3 &&
   sk_verify_frame(2, 0, 2, 1, 12, 11) == 3 &&
   sk_verify_frame(2, 0, 3, 1, 12, 11) == 5 &&
   sk_verify_frame(2, 1, 0, 0, 12, 11) == 2 &&
   sk_verify_frame(0, 0, 0, 0, 9, 9) == 4 &&
   sk_rotate_epoch(0, 2, 5, 0, 0, 1) == 3 &&
   sk_rotate_epoch(0, 2, 0, 0, 0, 1) == 4 &&
   sk_rotate_epoch(0, 3, 0, 1, 1, 0) == 5 &&
   sk_rotate_epoch(0, 3, 2, 1, 1, 0) == 0 &&
   sk_rotate_epoch(1, 2, 0, 0, 0, 1) == 2 &&
   sk_rehandshake(0, 1, 1, 1, 0, 2) == 4 &&
   sk_rehandshake(0, 1, 1, 0, 1, 2) == 5 &&
   sk_rehandshake(1, 1, 1, 1, 0, 2) == 2 &&
   sk_rehandshake(0, 0, 1, 1, 0, 2) == 3 &&
   sk_rehandshake(0, 1, 1, 0, 0, 2) == 0) ? 0 : 1;

fn main() -> int = sk_selftest();
