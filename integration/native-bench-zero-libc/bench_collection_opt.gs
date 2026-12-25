// Pure-GS Zero-Libc Benchmark: collection_opt (map/filter fusion cardinality & cost)
// Source: scripts/benchmark-native-collection-opt.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_collection_opt(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let len = 16 + ((n + s * 3) % 1024) in
  let kept = (len * 3) / 4 in
  let unfused_allocs = len + kept in
  let fused_allocs = kept in
  let saved = unfused_allocs - fused_allocs in
  (len * 2 + kept * 5 + saved * 11 + n) % 2147483647;
