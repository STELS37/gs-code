// Pure-GS Zero-Libc Benchmark: tensor_portfolio (kernel strategy cost ranking)
// Source: scripts/benchmark-native-tensor-portfolio.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_portfolio(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let c0 = 100 + ((n * 7 + s * 3) % 500) in
  let c1 = 90 + ((n * 5 + s * 11) % 500) in
  let c2 = 80 + ((n * 13 + s * 2) % 500) in
  let m01 = c0 < c1 ? c0 : c1 in
  let best = m01 < c2 ? m01 : c2 in
  (c0 + c1 * 2 + c2 * 3 + best * 19 + n) % 2147483647;
