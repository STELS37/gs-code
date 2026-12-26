// tools/gs-compute-worker/gs_compute_plane_facade.gs — Pure-GS Zero-Libc Unified
// Compute-Plane Facade over Direct Dispatch, Failover Balancer/Circuit Breaker,
// Bounded Telemetry Ring Classifier & Health-Probe Scheduler.
// Clean 6-arg ABI entrypoints ready for persistent daemon listener integration.

fn cp_select_node(local_ok: int, rem1_ok: int, rem2_ok: int) -> int =
  rem2_ok == 1 ? 12 : (rem1_ok == 1 ? 11 : (local_ok == 1 ? 10 : 2));

fn cp_request(lane: int, slack_ok: int, magic_ok: int,
              local_ok: int, rem1_ok: int, rem2_ok: int) -> int =
  (lane < 0 || slack_ok < 0 || slack_ok > 1 || magic_ok < 0 || magic_ok > 1 ||
   local_ok < 0 || local_ok > 1 || rem1_ok < 0 || rem1_ok > 1 || rem2_ok < 0 || rem2_ok > 1) ? 3 :
  (magic_ok != 1 ? 2 :
   (lane == 0 ? cp_select_node(local_ok, rem1_ok, rem2_ok) :
    (lane == 1 ? (slack_ok == 1 ? cp_select_node(local_ok, rem1_ok, rem2_ok) : 1) : 3)));

fn cp_probe(cb_state: int, fail_streak: int, last_rc: int,
            cooldown_elapsed: int, probe_ok: int, fail_thresh: int) -> int =
  (cb_state < 0 || cb_state > 2 || fail_streak < 0 || last_rc < 0 || last_rc > 3 ||
   cooldown_elapsed < 0 || cooldown_elapsed > 1 || probe_ok < 0 || probe_ok > 1 ||
   fail_thresh < 1) ? 3 :
  (cb_state == 0 ?
    (last_rc == 0 ? 0 : (fail_streak >= fail_thresh ? 2 : 0)) :
   (cb_state == 2 ?
    (cooldown_elapsed == 1 ? 1 : 2) :
    ((probe_ok == 1 && last_rc == 0) ? 0 : 2)));

fn cp_telemetry(node_id: int, cb_state: int, latency_us: int,
                p50_lim_us: int, p95_lim_us: int, head_64: int) -> int =
  (node_id < 0 || node_id > 2 || cb_state < 0 || cb_state > 2 ||
   latency_us < 0 || latency_us > 60000000 || p50_lim_us < 1 || p95_lim_us < p50_lim_us ||
   head_64 < 0 || head_64 > 63) ? 3 :
  (cb_state == 2 ? 20 :
   (cb_state == 1 ? 21 :
    (latency_us <= p50_lim_us ? 10 :
     (latency_us <= p95_lim_us ? 11 : 12))));

fn cp_snapshot_code(local_cb: int, rem1_cb: int, rem2_cb: int,
                    ring_head: int, last_lat_bucket: int, fail_streak: int) -> int =
  (local_cb < 0 || local_cb > 2 || rem1_cb < 0 || rem1_cb > 2 || rem2_cb < 0 || rem2_cb > 2 ||
   ring_head < 0 || ring_head > 63 || last_lat_bucket < 0 || last_lat_bucket > 2 ||
   fail_streak < 0) ? 3 :
  ((local_cb == 2 && rem1_cb == 2 && rem2_cb == 2) ? 2 :
   ((local_cb == 1 || rem1_cb == 1 || rem2_cb == 1) ? 20 :
    ((rem1_cb == 2 && rem2_cb == 2 && local_cb == 0) ? 21 :
     ((local_cb == 0 && rem1_cb == 0 && rem2_cb == 0 && last_lat_bucket == 0) ? 30 : 22))));

fn cp_selftest() -> int =
  (cp_request(0, 0, 1, 1, 1, 1) == 12 &&
   cp_request(0, 0, 1, 1, 1, 0) == 11 &&
   cp_request(0, 0, 1, 1, 0, 0) == 10 &&
   cp_request(0, 0, 1, 0, 0, 0) == 2 &&
   cp_request(0, 1, 0, 1, 1, 1) == 2 &&
   cp_request(1, 0, 1, 1, 1, 1) == 1 &&
   cp_request(1, 1, 1, 1, 1, 1) == 12 &&
   cp_probe(0, 0, 0, 0, 0, 3) == 0 &&
   cp_probe(0, 3, 2, 0, 0, 3) == 2 &&
   cp_probe(2, 3, 2, 1, 0, 3) == 1 &&
   cp_probe(1, 3, 0, 1, 1, 3) == 0 &&
   cp_telemetry(2, 0, 280, 500, 1500, 0) == 10 &&
   cp_telemetry(2, 0, 2400, 500, 1500, 1) == 12 &&
   cp_telemetry(2, 2, 2400, 500, 1500, 2) == 20 &&
   cp_telemetry(2, 1, 350, 500, 1500, 3) == 21 &&
   cp_snapshot_code(0, 0, 0, 0, 0, 0) == 30 &&
   cp_snapshot_code(0, 0, 2, 1, 2, 3) == 22 &&
   cp_snapshot_code(0, 2, 2, 2, 2, 3) == 21 &&
   cp_snapshot_code(0, 0, 1, 3, 0, 3) == 20 &&
   cp_snapshot_code(2, 2, 2, 4, 2, 5) == 2) ? 0 : 1;

fn main() -> int = cp_selftest();
