// Pure-GS Zero-Libc Benchmark: proof_cache (content-addressed proof hit/miss accounting)
// Source: scripts/benchmark-native-proof-cache.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_proof_cache(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let queries = 20 + ((n + s * 7) % 400) in
  let hits = (queries * 4) / 5 in
  let misses = queries - hits in
  let hash_acc = ((n * 2654435761) % 2147483647) + ((s * 40503) % 65537) in
  let hit_cost = hits * 2 + misses * 37 in
  (hit_cost * 7 + hits * 11 + misses * 13 + (hash_acc % 65521) + n) % 2147483647;
