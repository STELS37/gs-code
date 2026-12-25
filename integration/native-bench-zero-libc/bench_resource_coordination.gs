// Pure-GS Zero-Libc Benchmark: resource_coordination (lease contention & fairness)
// Source: scripts/benchmark-native-resource-coordination.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_resource_coordination(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let workers = 2 + ((n + s * 3) % 32) in
  let slots = 1 + ((n * 3 + s) % 16) in
  let wait_q = workers > slots ? workers - slots : 0 in
  let grant = workers < slots ? workers : slots in
  (workers * 5 + slots * 11 + wait_q * 17 + grant * 7 + n) % 2147483647;
