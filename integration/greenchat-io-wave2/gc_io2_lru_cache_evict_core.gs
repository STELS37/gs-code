// Pure-GS zero-libc replacement for gc_io2_lru_cache_evict_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (used, entry, max_b).
// Encoding: 0 = INSERT 0, 1 = SKIP_TOO_LARGE 0, 2 + need * 4 = EVICT <need>.
// Invalid inputs (max_b <= 0 or used < 0 or entry < 0) return -1 (rc=3 fail-closed).

fn lru_cache_evict(used:int, entry:int, max_b:int) -> int =
  (max_b <= 0 || used < 0 || entry < 0) ? -1 :
  (entry > max_b ? 1 :
   (used <= max_b - entry ? 0 :
    2 + (entry - (max_b - used)) * 4));
