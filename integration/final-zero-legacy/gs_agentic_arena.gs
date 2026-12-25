// GS-CODE-FINAL-ZERO-LEGACY-SCRIPTS-CLOSURE
// Pure-GS zero-libc contract covering all 16 benchmarks/agentic-arena tasks.
module final_zero_legacy_arena

const O_NOFOLLOW = 0400000
const EXIT_GROUP = 231
const TASK_COUNT = 16

fn clamp_i64(x: i64, lo: i64, hi: i64): i64 {
  if (x < lo) { return lo }
  if (x > hi) { return hi }
  return x
}
