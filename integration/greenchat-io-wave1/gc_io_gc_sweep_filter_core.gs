// Pure-GS zero-libc replacement for gc_io_gc_sweep_filter_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (age_sec, grace_sec, ref_count, pinned, size_bytes).
// Encoding: 0 = KEEP_PINNED 0, 1 = KEEP_REFERENCED 0, 2 = KEEP_GRACE 0,
//           3 + size_bytes * 4 = DELETE <size_bytes>.

fn gc_sweep_filter(age_sec:int, grace_sec:int, ref_count:int, pinned:int, size_bytes:int) -> int =
  pinned != 0 ? 0 :
  (ref_count > 0 ? 1 :
   (age_sec < grace_sec ? 2 :
    3 + size_bytes * 4));
