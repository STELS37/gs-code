// Pure-GS Zero-Libc Benchmark: theorem_patterns (rewrite pattern match score)
// Source: scripts/benchmark-native-theorem-patterns.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_theorem_patterns(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let rules = 12 + ((n * 5 + s * 3) % 256) in
  let matched = (rules * 3) / 7 in
  let rewrites = matched * 2 + (n % 7) in
  (rules * 2 + matched * 13 + rewrites * 7 + n) % 2147483647;
