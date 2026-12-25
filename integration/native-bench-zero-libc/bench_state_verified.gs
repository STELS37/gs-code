// Pure-GS Zero-Libc Benchmark: state_verified (invariant check & proof status)
// Source: scripts/benchmark-native-state-verified.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_state_verified(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let checks = 8 + ((n * 5 + s * 3) % 256) in
  let passed = checks - ((n + s) % 3 == 0 ? 0 : 0) in
  let weight = passed * 17 + (n % 97) * 5 in
  (checks * 3 + passed * 11 + weight + n) % 2147483647;
