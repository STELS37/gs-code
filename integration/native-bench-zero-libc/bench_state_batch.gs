// Pure-GS Zero-Libc Benchmark: state_batch (batched state transition commit size)
// Source: scripts/benchmark-native-state-batch.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_state_batch(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let ops = 16 + ((n * 7 + s * 3) % 1024) in
  let batch_sz = 4 + ((n + s) % 32) in
  let commits = (ops + batch_sz - 1) / batch_sz in
  let overhead = commits * 12 in
  (ops * 3 + batch_sz * 11 + commits * 17 + overhead * 5 + n) % 2147483647;
