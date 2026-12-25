// Pure-GS Zero-Libc Benchmark: tensor_row_reuse (row-tile cache hit accounting)
// Source: scripts/benchmark-native-tensor-row-reuse.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_row_reuse(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let rows = 16 + ((n * 5 + s * 3) % 512) in
  let hits = (rows * 7) / 10 in
  let misses = rows - hits in
  let saved = hits * 12 in
  (rows * 2 + hits * 11 + misses * 17 + saved * 3 + n) % 2147483647;
