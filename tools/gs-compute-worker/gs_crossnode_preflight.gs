// tools/gs-compute-worker/gs_crossnode_preflight.gs — Pure-GS Zero-Libc
// Cross-Node Activation Pre-Flight Probe & Cutover Readiness Gate.
// Verifies peer-identity pin configuration, epoch key-rotation alignment,
// MTU/frame-size budget, and timeout/circuit-breaker bounds before live cutover.
// Zero dynamic allocations; fail-closed on misconfigured or degraded peers.
//
// pf_check_peer return codes:
//   0 = PF_OK (peer ready for live cross-node cutover)
//   1 = PF_INVALID (out-of-range peer_id / invalid flag)
//   2 = PF_REJECT_PIN (missing or mismatched peer-identity pin)
//   3 = PF_REJECT_EPOCH_SKEW (epoch drift exceeds 1-epoch grace window)
//   4 = PF_REJECT_MTU (MTU below 1280 or above 9000 bytes)
//   5 = PF_REJECT_BOUNDS (timeout outside 100..60000 ms or cb threshold outside 1..16)

fn pf_check_peer(peer_id: int, peer_pin_ok: int, epoch_skew: int,
                 mtu_bytes: int, timeout_ms: int, cb_err_thresh: int) -> int =
  (peer_id < 0 || peer_id > 2 || peer_pin_ok < 0 || peer_pin_ok > 1) ? 1 :
  (peer_pin_ok != 1 ? 2 :
   ((epoch_skew < 0 || epoch_skew > 1) ? 3 :
    ((mtu_bytes < 1280 || mtu_bytes > 9000) ? 4 :
     ((timeout_ms < 100 || timeout_ms > 60000 ||
       cb_err_thresh < 1 || cb_err_thresh > 16) ? 5 : 0))));

fn pf_selftest() -> int =
  (pf_check_peer(0, 1, 0, 1500, 5000, 3) == 0 &&
   pf_check_peer(1, 1, 1, 1280, 1000, 5) == 0 &&
   pf_check_peer(2, 1, 0, 9000, 60000, 16) == 0 &&
   pf_check_peer(0, 0, 0, 1500, 5000, 3) == 2 &&
   pf_check_peer(1, 1, 2, 1500, 5000, 3) == 3 &&
   pf_check_peer(1, 1, -1, 1500, 5000, 3) == 3 &&
   pf_check_peer(2, 1, 0, 1200, 5000, 3) == 4 &&
   pf_check_peer(2, 1, 0, 9200, 5000, 3) == 4 &&
   pf_check_peer(0, 1, 0, 1500, 50, 3) == 5 &&
   pf_check_peer(0, 1, 0, 1500, 5000, 0) == 5 &&
   pf_check_peer(3, 1, 0, 1500, 5000, 3) == 1) ? 0 : 1;

fn main() -> int = pf_selftest();
