// Pure-GS Zero-Libc Benchmark: state_effects (read/write effect set accounting)
// Source: scripts/benchmark-native-state-effects.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_state_effects(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let reads = 4 + ((n * 3 + s * 5) % 128) in
  let writes = 1 + ((n + s * 3) % 64) in
  let pure_ops = (reads * 2) / 3 in
  let conflicts = (writes * (writes + 1)) / 8 in
  (reads * 3 + writes * 13 + pure_ops * 5 + conflicts * 7 + n) % 2147483647;
