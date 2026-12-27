/// Cutover manifest & AI-cloud shadow-parity contract (markdown retired):
/// - solve(rss_mb, target_rss_mb, fd_ok, wal_ok, rollback_ok, fenced_clear): 0=ready, 1=ready_with_reclaim, 20..23=blocked
/// - order-worker (de3) & earnings.router (de3): 32 MB RSS ceiling, atomic rollback <1s on watchdog rc>=10 (10=WAL,11=stall,12=RSS,13=FD,14=lat3)
/// - Staged order: order-worker -> earnings.router -> clone-manager -> gs-mail-mx2 -> mcp-webagents (de3/de2), total 3041->344 MB (reclaim ~2697 MB)
// Pure zero-libc fleet owner-window cutover pre-flight check.
// ABI: Frame-ABI v1 (<6Q -> <Q); rc=2 on empty/short/truncated input.
// Return codes: 0=ready, 1=ready_with_reclaim, 20=block_fenced, 21=block_wal, 22=block_rollback, 23=block_fd.
/// Evaluate fleet cutover preflight from RSS, FD, WAL, rollback, and fence checks.
fn w33_fleet_cuto_8_solve(rss_mb:int, target_rss_mb:int, fd_ok:int, wal_ok:int, rollback_ok:int, fenced_clear:int) -> int =
  fenced_clear == 0 ? 20 :
  wal_ok == 0 ? 21 :
  rollback_ok == 0 ? 22 :
  fd_ok == 0 ? 23 :
  rss_mb > target_rss_mb ? 1 :
  0;
