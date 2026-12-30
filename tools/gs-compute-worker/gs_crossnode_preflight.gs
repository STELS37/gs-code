// tools/gs-compute-worker/gs_crossnode_preflight.gs — Pure-GS Zero-Libc
// Cross-Node Activation Pre-Flight Probe & Narrow-Tunnel MTU Routing Guard.
// Verifies peer-identity pin configuration, epoch key-rotation alignment,
// MTU/frame-size budget, timeout/circuit-breaker bounds, and safe route
// selection across de3 (0), de2-netcup (1), and ru-spaceweb (2).
// Zero dynamic allocations; fail-closed on misconfigured or degraded peers.
//
// pf_check_peer return codes:
//   0 = PF_OK (peer ready for live cross-node cutover)
//   1 = PF_INVALID (out-of-range peer_id / invalid flag)
//   2 = PF_REJECT_PIN (missing or mismatched peer-identity pin)
//   3 = PF_REJECT_EPOCH_SKEW (epoch drift exceeds 1-epoch grace window)
//   4 = PF_REJECT_MTU (MTU below 1280 or above 9000 bytes)
//   5 = PF_REJECT_BOUNDS (timeout outside 100..60000 ms or cb threshold outside 1..16)
//
// pf_select_route return codes:
//   0 = RT_PRIMARY (verified full-MTU physical path selected)
//   1 = RT_INVALID (out-of-range peer_id / flag / negative MTU)
//   2 = RT_REJECT_PIN (missing or mismatched peer-identity pin)
//   3 = RT_REJECT_EPOCH_SKEW (epoch drift exceeds 1-epoch grace window)
//   4 = RT_REJECT_NARROW_MTU (no safe path within 1280..9000 bytes, fail-closed)
//   5 = RT_OVERLAY (verified full-MTU overlay tunnel selected)
//   6 = RT_FALLBACK_PRIMARY (overlay below 1280B e.g. ru-spaceweb 1200B; fell back to full-MTU primary)

/// Validate peer pin verification status and epoch skew bounds for peer_id.
fn pf_check_peer(peer_id: int, peer_pin_ok: int, epoch_skew: int,
                 mtu_bytes: int, timeout_ms: int, cb_err_thresh: int) -> int =
  (peer_id < 0 || peer_id > 2 || peer_pin_ok < 0 || peer_pin_ok > 1) ? 1 :
  (peer_pin_ok != 1 ? 2 :
   ((epoch_skew < 0 || epoch_skew > 1) ? 3 :
    ((mtu_bytes < 1280 || mtu_bytes > 9000) ? 4 :
     ((timeout_ms < 100 || timeout_ms > 60000 ||
       cb_err_thresh < 1 || cb_err_thresh > 16) ? 5 : 0))));

/// Select the best route path for peer_id from primary and overlay MTUs.
fn pf_select_route(peer_id: int, primary_mtu: int, overlay_mtu: int,
                   prefer_overlay: int, pin_ok: int, epoch_skew: int) -> int =
  (peer_id < 0 || peer_id > 2 || prefer_overlay < 0 || prefer_overlay > 1 ||
   pin_ok < 0 || pin_ok > 1 || primary_mtu < 0 || overlay_mtu < 0) ? 1 :
  (pin_ok != 1 ? 2 :
   ((epoch_skew < 0 || epoch_skew > 1) ? 3 :
    (prefer_overlay == 1 ?
      ((overlay_mtu >= 1280 && overlay_mtu <= 9000) ? 5 :
       ((primary_mtu >= 1280 && primary_mtu <= 9000) ? 6 : 4)) :
      ((primary_mtu >= 1280 && primary_mtu <= 9000) ? 0 :
       ((overlay_mtu >= 1280 && overlay_mtu <= 9000) ? 5 : 4)))));

/// Run the built-in self-test for cross-node preflight checks.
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
   pf_check_peer(3, 1, 0, 1500, 5000, 3) == 1 &&
   pf_select_route(0, 1500, 1420, 1, 1, 0) == 5 &&
   pf_select_route(1, 1500, 1420, 1, 1, 1) == 5 &&
   pf_select_route(2, 1500, 1200, 1, 1, 0) == 6 &&
   pf_select_route(2, 1500, 1200, 0, 1, 0) == 0 &&
   pf_select_route(2, 1200, 1200, 1, 1, 0) == 4 &&
   pf_select_route(2, 1200, 1200, 0, 1, 0) == 4 &&
   pf_select_route(2, 1200, 1420, 0, 1, 0) == 5 &&
   pf_select_route(2, 1500, 1200, 1, 0, 0) == 2 &&
   pf_select_route(2, 1500, 1200, 1, 1, 2) == 3 &&
   pf_select_route(3, 1500, 1420, 1, 1, 0) == 1 &&
   pf_select_route(0, -1, 1420, 1, 1, 0) == 1) ? 0 : 1;

/// Entry point returning the cross-node preflight self-test verdict.
effect(io, write) fn main() -> int = pf_selftest();
