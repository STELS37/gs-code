// Pure-GS Zero-Libc Benchmark: relation_incremental (delta-tuple propagation)
// Source: scripts/benchmark-native-relation-incremental.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_relation_incremental(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let base = 100 + ((n * 13 + s * 7) % 5000) in
  let ins = 1 + ((n + s * 3) % 64) in
  let del = 1 + ((n * 2 + s) % 32) in
  let delta = ins + del in
  let next_sz = base + ins - del in
  (base + ins * 17 + del * 13 + delta * 5 + next_sz * 2 + n) % 2147483647;
