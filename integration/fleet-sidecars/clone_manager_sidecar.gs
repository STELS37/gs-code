/// Blue/green cutover contract (markdown retired):
/// - MemoryMax=32M, atomic rollback <1s on watchdog rc>=10
/// - clone-manager (de2): 154.4 MB -> <=16 MB target; gs-mail-mx2 (de3): 238 MB -> <=16 MB target
/// - Pre-flight: tools/gs-fleet-watchdog/fleet_cutover_preflight.gs (0/1 ready, 20..23 abort)
// Pure zero-libc clone-manager sync/backup guard sidecar.
/// Evaluate clone manager readiness from sync, backup, disk, lock, and fence checks.
fn w32_clone_mana_6_solve(repo_sync_ok:int, backup_ok:int, disk_ok:int, lock_free:int, retry_cnt:int, fenced_clear:int) -> int =
  fenced_clear == 0 ? 10 :
  disk_ok == 0 ? 11 :
  backup_ok == 0 ? 12 :
  lock_free == 0 ? 1 :
  retry_cnt > 3 ? 13 :
  repo_sync_ok == 1 ? 0 :
  2;
