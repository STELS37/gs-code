// Pure-GS Zero-Libc Benchmark: arithmetic_cost (op-cost estimator for fused arithmetic)
// Source: scripts/benchmark-native-arithmetic-cost.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_arithmetic_cost(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let adds = 4 + ((n + s) % 32) in
  let muls = 2 + ((n * 3 + s) % 16) in
  let divs = 1 + ((n * 5 + s) % 8) in
  let base_cost = adds * 1 + muls * 4 + divs * 18 in
  let fused_cost = adds * 1 + muls * 3 + divs * 12 in
  let saved = base_cost - fused_cost in
  (base_cost * 7 + fused_cost * 5 + saved * 11 + n) % 2147483647;
