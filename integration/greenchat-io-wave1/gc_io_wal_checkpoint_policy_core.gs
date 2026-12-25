// Pure-GS zero-libc replacement for gc_io_wal_checkpoint_policy_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (wal_b, busy_frames, readers, soft_mb, hard_mb).
// Returns: -1 = ERR (bad thresholds), 0 = NONE, 1 = PASSIVE,
//           2 = PASSIVE_DEFERRED, 3 = TRUNCATE, 4 = RESTART.

fn wal_checkpoint_policy(wal_b:int, busy_frames:int, readers:int, soft_mb:int, hard_mb:int) -> int =
  (soft_mb < 0 || hard_mb < soft_mb) ? -1 :
  (wal_b >= hard_mb * 1048576 ?
    ((readers == 0 && busy_frames == 0) ? 3 : 4) :
   (wal_b >= soft_mb * 1048576 ?
     (readers == 0 ? 1 : 2) : 0));
