// tools/gs-compute-worker/gs_failover_balancer.gs — Pure-GS Zero-Libc Multi-Node
// Health, Circuit-Breaker & Failover Balancer over GSDW0001 Direct Worker Dispatch.
// States: 0 = CLOSED (healthy), 1 = HALF_OPEN (recovery probe), 2 = OPEN (tripped).
// Route codes:
//   12 = ROUTE_RU (preferred remote offload)
//   11 = ROUTE_DE2 (secondary remote failover)
//   10 = ROUTE_LOCAL (fail-open local fallback)
//    1 = REJECT_THROTTLED (bulk GCRA backpressure)
//    2 = FAIL_CLOSED (corrupt header / timeout / all nodes down)
//    3 = INVALID_INPUT

fn cb_next_state(cur_state: int, fail_streak: int, last_rc: int,
                 cooldown_elapsed: int, probe_ok: int, fail_thresh: int) -> int =
  (cur_state < 0 || cur_state > 2 || fail_streak < 0 || last_rc < 0 || last_rc > 3 ||
   cooldown_elapsed < 0 || cooldown_elapsed > 1 || probe_ok < 0 || probe_ok > 1 ||
   fail_thresh < 1) ? 3 :
  (cur_state == 0 ?
    (last_rc == 0 ? 0 : (fail_streak >= fail_thresh ? 2 : 0)) :
   (cur_state == 2 ?
    (cooldown_elapsed == 1 ? 1 : 2) :
    ((probe_ok == 1 && last_rc == 0) ? 0 : 2)));

fn cb_can_send(state: int, latency_ok: int, overload_flag: int) -> int =
  (state < 0 || state > 2 || latency_ok < 0 || latency_ok > 1 ||
   overload_flag < 0 || overload_flag > 1) ? 3 :
  (state == 2 ? 0 :
   (overload_flag == 1 ? 0 :
    (state == 1 ? 1 :
     (latency_ok == 1 ? 1 : 0))));

fn bal_select_node(local_ok: int, rem1_ok: int, rem2_ok: int, prefer_node: int) -> int =
  (local_ok < 0 || local_ok > 1 || rem1_ok < 0 || rem1_ok > 1 ||
   rem2_ok < 0 || rem2_ok > 1 || prefer_node < 0 || prefer_node > 2) ? 3 :
  (prefer_node == 2 ?
    (rem2_ok == 1 ? 12 : (rem1_ok == 1 ? 11 : (local_ok == 1 ? 10 : 2))) :
   (prefer_node == 1 ?
    (rem1_ok == 1 ? 11 : (rem2_ok == 1 ? 12 : (local_ok == 1 ? 10 : 2))) :
    (local_ok == 1 ? 10 : (rem2_ok == 1 ? 12 : (rem1_ok == 1 ? 11 : 2)))));

fn bal_dispatch_outcome(lane: int, slack_ok: int, magic_ok: int,
                        local_ok: int, rem1_ok: int, rem2_ok: int) -> int =
  (lane < 0 || slack_ok < 0 || slack_ok > 1 || magic_ok < 0 || magic_ok > 1 ||
   local_ok < 0 || local_ok > 1 || rem1_ok < 0 || rem1_ok > 1 || rem2_ok < 0 || rem2_ok > 1) ? 3 :
  (magic_ok != 1 ? 2 :
   (lane == 0 ? bal_select_node(local_ok, rem1_ok, rem2_ok, 2) :
    (lane == 1 ? (slack_ok == 1 ? bal_select_node(local_ok, rem1_ok, rem2_ok, 2) : 1) : 3)));

fn bal_selftest() -> int =
  (cb_next_state(0, 0, 0, 0, 0, 3) == 0 &&
   cb_next_state(0, 1, 2, 0, 0, 3) == 0 &&
   cb_next_state(0, 3, 2, 0, 0, 3) == 2 &&
   cb_next_state(2, 3, 2, 0, 0, 3) == 2 &&
   cb_next_state(2, 3, 2, 1, 0, 3) == 1 &&
   cb_next_state(1, 3, 0, 1, 1, 3) == 0 &&
   cb_next_state(1, 3, 2, 1, 0, 3) == 2 &&
   cb_can_send(0, 1, 0) == 1 &&
   cb_can_send(0, 0, 0) == 0 &&
   cb_can_send(0, 1, 1) == 0 &&
   cb_can_send(2, 1, 0) == 0 &&
   cb_can_send(1, 0, 0) == 1 &&
   bal_dispatch_outcome(0, 0, 1, 1, 1, 1) == 12 &&
   bal_dispatch_outcome(0, 0, 1, 1, 1, 0) == 11 &&
   bal_dispatch_outcome(0, 0, 1, 1, 0, 0) == 10 &&
   bal_dispatch_outcome(0, 0, 1, 0, 0, 0) == 2 &&
   bal_dispatch_outcome(0, 1, 0, 1, 1, 1) == 2 &&
   bal_dispatch_outcome(1, 0, 1, 1, 1, 1) == 1 &&
   bal_dispatch_outcome(1, 1, 1, 1, 1, 1) == 12 &&
   bal_dispatch_outcome(9, 1, 1, 1, 1, 1) == 3) ? 0 : 1;

fn main() -> int = bal_selftest();
