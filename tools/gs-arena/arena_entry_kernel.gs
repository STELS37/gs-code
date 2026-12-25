// Pure-GS zero-libc replacement for legacy gs_arena_entry.c selftest gate.
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Validates that the arena score for an exact match strictly exceeds mismatch:
//   score_ok       : arena_score() result on exact parity match
//   score_mismatch : arena_score() result on mismatch
// Returns 1 if valid (score_ok > score_mismatch && score_ok > 0), 0 otherwise.

fn arena_entry_ok(score_ok:int, score_mismatch:int) -> int =
  (score_ok > score_mismatch && score_ok > 0) ? 1 : 0;
