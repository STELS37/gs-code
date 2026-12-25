// Pure-GS Zero-Libc Benchmark: resources (quota headroom & utilization check)
// Source: scripts/benchmark-native-resources.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_resources(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let cpu_pct = 5 + ((n * 3 + s * 7) % 90) in
  let mem_pct = 10 + ((n * 5 + s * 3) % 85) in
  let io_pct = 1 + ((n + s * 11) % 70) in
  let headroom = (100 - cpu_pct) + (100 - mem_pct) + (100 - io_pct) in
  (cpu_pct * 7 + mem_pct * 11 + io_pct * 13 + headroom * 5 + n) % 2147483647;
