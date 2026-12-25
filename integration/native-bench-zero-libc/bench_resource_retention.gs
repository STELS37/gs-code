// Pure-GS Zero-Libc Benchmark: resource_retention (eviction TTL & keep-set bytes)
// Source: scripts/benchmark-native-resource-retention.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_resource_retention(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let objs = 32 + ((n * 5 + s * 3) % 1024) in
  let expired = objs / 5 in
  let kept = objs - expired in
  let freed_kb = expired * 4 in
  (objs * 2 + expired * 13 + kept * 5 + freed_kb * 3 + n) % 2147483647;
