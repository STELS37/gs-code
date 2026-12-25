// Pure-GS zero-libc replacement for gc_io2_fsync_coalesce_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (pend_b, pend_ops, age_ms, max_b, max_ops, max_ms).
// Returns: 0 = DEFER, 1 = FLUSH_BYTES, 2 = FLUSH_OPS, 3 = FLUSH_AGE.

fn fsync_coalesce(pend_b:int, pend_ops:int, age_ms:int, max_b:int, max_ops:int, max_ms:int) -> int =
  (pend_ops == 0 && pend_b == 0) ? 0 :
  (pend_b >= max_b ? 1 :
   (pend_ops >= max_ops ? 2 :
    (age_ms >= max_ms ? 3 : 0)));
