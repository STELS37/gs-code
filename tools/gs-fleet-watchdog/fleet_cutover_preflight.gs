// Pure zero-libc fleet owner-window cutover pre-flight check.
// ABI: Frame-ABI v1 (<6Q -> <Q); rc=2 on empty/short/truncated input.
// Return codes: 0=ready, 1=ready_with_reclaim, 20=block_fenced, 21=block_wal, 22=block_rollback, 23=block_fd.
fn solve(rss_mb:int, target_rss_mb:int, fd_ok:int, wal_ok:int, rollback_ok:int, fenced_clear:int) -> int =
  fenced_clear == 0 ? 20 :
  wal_ok == 0 ? 21 :
  rollback_ok == 0 ? 22 :
  fd_ok == 0 ? 23 :
  rss_mb > target_rss_mb ? 1 :
  0;
