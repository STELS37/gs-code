// Pure-GS Zero-Libc Benchmark: memory_fragments (slab fragmentation & coalesce metric)
// Source: scripts/benchmark-native-memory-fragments.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_memory_fragments(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let cap = 4096 + ((n * 16 + s * 8) % 8192) in
  let used = 512 + ((n * 13 + s * 5) % (cap - 512)) in
  let holes = 1 + ((n + s * 3) % 32) in
  let free = cap - used in
  let avg_hole = free / holes in
  (cap + used * 3 + free * 5 + avg_hole * 11 + holes * 17 + n) % 2147483647;
