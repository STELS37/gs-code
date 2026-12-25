// Pure-GS zero-libc replacement for gc_io2_wal_pragma_advisor_core.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Inputs: (ram_mb, strict) where strict is 0 (NORMAL) or 1 (FULL).
// Encoding: cache_kb * 2 + strict (bit 0 = strict, val >> 1 = cache_kb).
// Invalid inputs (ram_mb <= 0 or strict not in {0, 1}) return -1 (rc=3 fail-closed).

fn wal_pragma_profile(ram_mb:int, strict:int) -> int =
  (ram_mb <= 0 || strict < 0 || strict > 1) ? -1 :
  ((ram_mb < 1024 ? 16384 : (ram_mb >= 8192 ? 131072 : 65536)) * 2 + strict);
