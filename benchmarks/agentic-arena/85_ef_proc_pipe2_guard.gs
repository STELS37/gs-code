import std/proc

// Verifies EF_PROC (bit 8, mask 256) syscall gate with pipe2(2) flag mask 0x80800 (526336).
// Returns 1 if pipe2(293) is allowed under (mask, pipe2_flags), 0 otherwise.
fn solve(mask:int, pipe2_flags:int) -> int =
  std_proc_ef_proc_allows(mask, 293, pipe2_flags);
