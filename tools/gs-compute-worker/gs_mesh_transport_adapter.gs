// tools/gs-compute-worker/gs_mesh_transport_adapter.gs — Pure-GS Zero-Libc
// Authenticated Framed Mesh-Transport Adapter & Replay-Safe Remote Worker Link.
// Sits between the GSDP0001 protocol handler and inter-node sockets.
// Return codes:
//   0 = MESH_FRAME_OK (pinned, authenticated, monotonic nonce, bounded)
//   1 = MESH_REJECT_BOUNDS (truncated / oversized)
//   2 = MESH_REJECT_AUTH_OR_PIN (forged MAC / unpinned peer, fail-closed)
//   3 = MESH_INVALID_INPUT
//   4 = MESH_REJECT_REPLAY (replayed / non-monotonic frame_seq, fail-closed)
//   5 = MESH_PEER_TIMEOUT (triggers failover to backup/local)

fn mesh_verify_frame(peer_id: int, peer_pin: int, mac_ok: int,
                     frame_seq: int, last_seq: int, payload_bytes: int) -> int =
  (peer_id < 0 || peer_id > 2 || peer_pin < 0 || peer_pin > 1 ||
   mac_ok < 0 || mac_ok > 1 || frame_seq < 0 || last_seq < 0 || payload_bytes < 0) ? 3 :
  ((peer_pin != 1 || mac_ok != 1) ? 2 :
   ((payload_bytes < 48 || payload_bytes > 4194304) ? 1 :
    (frame_seq <= last_seq ? 4 : 0)));

fn mesh_route_with_timeout(peer_id: int, peer_pin: int, mac_ok: int,
                           frame_seq: int, last_seq: int, timeout_ms: int) -> int =
  (timeout_ms < 0 || timeout_ms > 60000) ? 3 :
  (timeout_ms == 0 ? 5 :
   mesh_verify_frame(peer_id, peer_pin, mac_ok, frame_seq, last_seq, 172));

fn mesh_selftest() -> int =
  (mesh_verify_frame(2, 1, 1, 10, 9, 172) == 0 &&
   mesh_verify_frame(1, 1, 1, 1, 0, 172) == 0 &&
   mesh_verify_frame(2, 0, 1, 10, 9, 172) == 2 &&
   mesh_verify_frame(2, 1, 0, 10, 9, 172) == 2 &&
   mesh_verify_frame(2, 1, 1, 9, 9, 172) == 4 &&
   mesh_verify_frame(2, 1, 1, 5, 9, 172) == 4 &&
   mesh_verify_frame(2, 1, 1, 10, 9, 32) == 1 &&
   mesh_verify_frame(2, 1, 1, 10, 9, 9000000) == 1 &&
   mesh_route_with_timeout(2, 1, 1, 10, 9, 0) == 5 &&
   mesh_route_with_timeout(2, 1, 1, 10, 9, 5000) == 0 &&
   mesh_verify_frame(9, 1, 1, 10, 9, 172) == 3) ? 0 : 1;

fn main() -> int = mesh_selftest();
