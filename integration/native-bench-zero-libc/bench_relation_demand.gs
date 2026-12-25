// Pure-GS Zero-Libc Benchmark: relation_demand (demand-driven tuple pull count)
// Source: scripts/benchmark-native-relation-demand.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_relation_demand(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let total = 64 + ((n * 7 + s * 5) % 4096) in
  let needed = 8 + ((n * 3 + s) % (total / 2)) in
  let skipped = total - needed in
  (total * 2 + needed * 11 + skipped * 3 + n) % 2147483647;
