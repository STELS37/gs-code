// Pure-GS Zero-Libc Benchmark: arithmetic_feedback (fixed-point feedback pass convergence)
// Source: scripts/benchmark-native-arithmetic-feedback.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_arithmetic_feedback(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let p0 = (n * 5 + s * 7) % 1024 in
  let p1 = p0 + ((p0 / 3) % 64) in
  let p2 = p1 + ((p1 / 5) % 32) in
  let p3 = p2 + ((p2 / 7) % 16) in
  let delta = p3 - p0 in
  (p0 + p1 * 2 + p2 * 3 + p3 * 5 + delta * 11 + n) % 2147483647;
