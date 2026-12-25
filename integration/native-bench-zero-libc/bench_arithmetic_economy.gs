// Pure-GS Zero-Libc Benchmark: arithmetic_economy (net instruction budget & CSE gain)
// Source: scripts/benchmark-native-arithmetic-economy.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_arithmetic_economy(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let terms = 5 + ((n + s * 2) % 29) in
  let shared = 2 + ((n * 2 + s) % 11) in
  let raw_ops = terms * 6 + shared * 4 in
  let opt_ops = terms * 3 + shared * 2 in
  let gain = raw_ops >= opt_ops ? raw_ops - opt_ops : 0 in
  let score = (gain * 100) / (raw_ops > 0 ? raw_ops : 1) in
  (raw_ops * 3 + opt_ops * 5 + gain * 9 + score * 13 + n) % 2147483647;
