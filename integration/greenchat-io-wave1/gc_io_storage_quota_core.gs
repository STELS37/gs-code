// Pure-GS zero-libc replacement for gc_io_storage_quota_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Mode 0 (--quota): (0, used, incoming, quota_mb, 0)
//   Returns 0 = OK, 1 = EXCEEDED, -1 = invalid/negative.
// Mode 1 (--disk):  (1, free_b, reserved_b, incoming_b, min_free_mb)
//   Returns rem * 2 + admit (bit 0 = admit, val >> 1 = remaining_b),
//   0 = DENY 0, -1 = invalid mode/negative.

fn storage_quota(mode:int, a:int, b:int, c:int, d:int) -> int =
  mode == 0 ?
    ((a < 0 || b < 0 || c < 0) ? -1 :
     (c == 0 ? 0 : (a + b > c * 1048576 ? 1 : 0))) :
  (mode == 1 ?
    ((a < 0 || b < 0 || c < 0 || d < 0) ? -1 :
     (a < b + c ? 0 :
      (a - (b + c)) * 2 + ((a - (b + c) >= d * 1048576) ? 1 : 0))) : -1);
