// Pure zero-libc unified 6-service post-cutover fleet watchdog core.
// ABI: Frame-ABI v1 (<6Q -> <Q); rc=2 on empty/short/truncated input.
// Return codes: 0=hold, 1=transient_warn, 10=rb_wal, 11=rb_stall, 12=rb_rss, 13=rb_fd, 14=rb_lat3.
/// Evaluate fleet watchdog alert decision from latency, RSS ceiling, FD drift, and fault flags.
fn fwc_solve(p95_us:int, lat_streak:int, rss_mb:int, rss_ceil:int, fd_drift:int, fault_flag:int) -> int =
  fault_flag == 1 ? 10 :
  fault_flag == 2 ? 11 :
  rss_mb > rss_ceil ? 12 :
  fd_drift > 2 ? 13 :
  p95_us > 2000 ? (lat_streak >= 3 ? 14 : 1) :
  0;
