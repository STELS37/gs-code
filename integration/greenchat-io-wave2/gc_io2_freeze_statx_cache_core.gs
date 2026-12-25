// Pure-GS zero-libc replacement for gc_io2_freeze_statx_cache_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (now_ms, last_check_ms, ttl_ms, last_exists).
// Returns: 0 = STATX_NEEDED, 1 = CACHE_HIT_MISS, 2 = FROZEN_BYPASS_CACHE.

fn freeze_statx_cache(now_ms:int, last_check_ms:int, ttl_ms:int, last_exists:int) -> int =
  last_exists != 0 ? 2 :
  (now_ms < last_check_ms ? 0 :
   (now_ms - last_check_ms < ttl_ms ? 1 : 0));
