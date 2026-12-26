// tools/gs-compute-worker/gs_telemetry_ring.gs — Pure-GS Zero-Libc Fixed-Size
// Telemetry Ring Classifier & Deterministic Health-Probe Backoff Scheduler.
// Nodes: 0 = local(de3), 1 = de2, 2 = ru-spaceweb.
// Circuit states: 0 = CLOSED, 1 = HALF_OPEN, 2 = OPEN.
// telem_ingest codes:
//   10 = RECORD_FAST_RESET_STREAK
//   11 = RECORD_WARN_KEEP_STATE
//   12 = RECORD_SLOW_INC_STREAK
//   20 = SCHEDULE_PROBE_BACKOFF (OPEN node)
//   21 = EVALUATE_RECOVERY_PROBE (HALF_OPEN node)
//    3 = INVALID_CORRUPT_SAMPLE (fail-closed)

fn ring_slot_64(head: int, wrap_flag: int) -> int =
  (head < 0 || head > 63 || wrap_flag < 0 || wrap_flag > 1) ? 9999 :
  ((head == 63 || wrap_flag == 1) ? 0 : (head + 1));

fn lat_bucket(latency_us: int, p50_lim_us: int, p95_lim_us: int) -> int =
  (latency_us < 0 || latency_us > 60000000 || p50_lim_us < 1 || p95_lim_us < p50_lim_us) ? 3 :
  (latency_us <= p50_lim_us ? 0 :
   (latency_us <= p95_lim_us ? 1 : 2));

fn probe_backoff_mult(fail_streak: int, max_mult: int, healthy_reset: int) -> int =
  (fail_streak < 0 || max_mult < 1 || max_mult > 64 ||
   healthy_reset < 0 || healthy_reset > 1) ? 0 :
  (healthy_reset == 1 ? 1 :
   (fail_streak == 0 ? 1 :
    (fail_streak == 1 ? (2 > max_mult ? max_mult : 2) :
     (fail_streak == 2 ? (4 > max_mult ? max_mult : 4) :
      (fail_streak == 3 ? (8 > max_mult ? max_mult : 8) :
       (fail_streak == 4 ? (16 > max_mult ? max_mult : 16) : max_mult))))));

fn telem_ingest(node_id: int, cb_state: int, latency_us: int,
                fail_streak: int, p50_lim_us: int, p95_lim_us: int) -> int =
  (node_id < 0 || node_id > 2 || cb_state < 0 || cb_state > 2 ||
   latency_us < 0 || latency_us > 60000000 || fail_streak < 0 ||
   p50_lim_us < 1 || p95_lim_us < p50_lim_us) ? 3 :
  (cb_state == 2 ? 20 :
   (cb_state == 1 ? 21 :
    (latency_us <= p50_lim_us ? 10 :
     (latency_us <= p95_lim_us ? 11 : 12))));

fn telem_selftest() -> int =
  (ring_slot_64(0, 0) == 1 &&
   ring_slot_64(62, 0) == 63 &&
   ring_slot_64(63, 0) == 0 &&
   ring_slot_64(10, 1) == 0 &&
   ring_slot_64(64, 0) == 9999 &&
   lat_bucket(300, 500, 1500) == 0 &&
   lat_bucket(800, 500, 1500) == 1 &&
   lat_bucket(2000, 500, 1500) == 2 &&
   lat_bucket(-1, 500, 1500) == 3 &&
   lat_bucket(70000000, 500, 1500) == 3 &&
   probe_backoff_mult(0, 16, 0) == 1 &&
   probe_backoff_mult(1, 16, 0) == 2 &&
   probe_backoff_mult(2, 16, 0) == 4 &&
   probe_backoff_mult(3, 16, 0) == 8 &&
   probe_backoff_mult(4, 16, 0) == 16 &&
   probe_backoff_mult(9, 16, 0) == 16 &&
   probe_backoff_mult(9, 16, 1) == 1 &&
   probe_backoff_mult(3, 4, 0) == 4 &&
   probe_backoff_mult(-1, 16, 0) == 0 &&
   telem_ingest(2, 0, 300, 0, 500, 1500) == 10 &&
   telem_ingest(2, 0, 900, 0, 500, 1500) == 11 &&
   telem_ingest(2, 0, 2000, 1, 500, 1500) == 12 &&
   telem_ingest(1, 2, 5000, 3, 500, 1500) == 20 &&
   telem_ingest(1, 1, 400, 3, 500, 1500) == 21 &&
   telem_ingest(9, 0, 300, 0, 500, 1500) == 3 &&
   telem_ingest(0, 0, -5, 0, 500, 1500) == 3) ? 0 : 1;

fn main() -> int = telem_selftest();
