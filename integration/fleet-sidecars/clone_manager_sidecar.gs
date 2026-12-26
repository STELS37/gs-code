// Pure zero-libc clone-manager sync/backup guard sidecar.
fn solve(repo_sync_ok:int, backup_ok:int, disk_ok:int, lock_free:int, retry_cnt:int, fenced_clear:int) -> int =
  fenced_clear == 0 ? 10 :
  disk_ok == 0 ? 11 :
  backup_ok == 0 ? 12 :
  lock_free == 0 ? 1 :
  retry_cnt > 3 ? 13 :
  repo_sync_ok == 1 ? 0 :
  2;
