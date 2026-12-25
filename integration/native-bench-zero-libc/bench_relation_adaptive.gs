// Pure-GS Zero-Libc Benchmark: relation_adaptive (adaptive join plan cost)
// Source: scripts/benchmark-native-relation-adaptive.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_relation_adaptive(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let left = 20 + ((n * 5 + s * 3) % 1024) in
  let right = 16 + ((n * 3 + s * 7) % 512) in
  let hash_cost = left + right * 2 in
  let merge_cost = (left + right) + (left / 8) in
  let best = hash_cost < merge_cost ? hash_cost : merge_cost in
  (left * 2 + right * 3 + best * 11 + n) % 2147483647;
