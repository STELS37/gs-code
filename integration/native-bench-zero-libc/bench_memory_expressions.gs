// Pure-GS Zero-Libc Benchmark: memory_expressions (slot-offset & alias hash check)
// Source: scripts/benchmark-native-memory-expressions.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_memory_expressions(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let base = 64 + ((n + s * 7) % 4096) in
  let stride = 8 * (1 + ((n + s) % 8)) in
  let idx = (n * 3 + s * 5) % 64 in
  let addr0 = base + idx * stride in
  let addr1 = base + (idx + 1) * stride in
  let span = addr1 - addr0 in
  (addr0 * 3 + addr1 * 5 + span * 13 + n) % 2147483647;
