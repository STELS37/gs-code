// Pure-GS zero-libc Agentic Arena Score Kernel (Shift #6).
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 Node, 0 Python).
//
// Deterministic scoring for held-out arena tasks:
//   Inputs (5 scalars):
//     expected_val : expected i64 output of the task
//     got_val      : actual i64 output from the compiled zero-libc ELF64
//     direct_ms    : compile latency (ms) of direct GS build
//     autofix_ms   : latency (ms) of autofix + compile build
//     elf_bytes    : size in bytes of the emitted ELF64 binary
//
//   Scoring (fail-closed):
//     - mismatch (expected_val != got_val) -> 0
//     - exact parity match                 -> 1000 base
//     - latency bonus                      -> +100 if autofix_ms <= direct_ms, +50 if autofix_ms <= direct_ms * 2
//     - compactness bonus                  -> +50 if elf_bytes <= 8192

/// Compute arena benchmark score from correctness, latencies, and ELF byte size.
fn arena_score(expected_val:int, got_val:int, direct_ms:int, autofix_ms:int, elf_bytes:int) -> int =
  expected_val != got_val ? 0 :
  let lat_bonus = autofix_ms <= direct_ms ? 100 : (autofix_ms <= (direct_ms * 2) ? 50 : 0) in
  let size_bonus = elf_bytes <= 8192 ? 50 : 0 in
  1000 + lat_bonus + size_bonus;
