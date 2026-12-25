// Pure-GS Zero-Libc Benchmark: synthesis (candidate cost scoring & selection)
// Source: scripts/benchmark-native-synthesis.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_synthesis(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let c0 = 50 + ((n * 13 + s) % 500) in
  let c1 = 50 + ((n * 17 + s * 3) % 500) in
  let c2 = 50 + ((n * 19 + s * 5) % 500) in
  let c3 = 50 + ((n * 23 + s * 7) % 500) in
  let m01 = c0 < c1 ? c0 : c1 in
  let m23 = c2 < c3 ? c2 : c3 in
  let best = m01 < m23 ? m01 : m23 in
  let pick = (best == c0) ? 0 : ((best == c1) ? 1 : ((best == c2) ? 2 : 3)) in
  let spread = (c0 + c1 + c2 + c3) - best * 4 in
  (best * 17 + pick * 197 + spread * 3 + n) % 2147483647;
