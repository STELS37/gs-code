// Pure-GS Zero-Libc Benchmark: active_goal_index (active goal lookup & priority score)
// Source: scripts/benchmark-native-active-goal-index.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_active_goal_index(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let goals = 8 + ((n + s * 3) % 256) in
  let active = (goals * 3) / 5 in
  let buckets = 16 in
  let probes = (active * 12) / buckets + 1 in
  (goals * 3 + active * 7 + probes * 11 + n) % 2147483647;
