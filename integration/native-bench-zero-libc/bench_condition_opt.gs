// Pure-GS Zero-Libc Benchmark: condition_opt (branch simplification & guard fold)
// Source: scripts/benchmark-native-condition-opt.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_condition_opt(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let a = (n + s) % 100 in
  let b = (n * 2 + s * 3) % 100 in
  let c = (n * 5 + s) % 100 in
  let g1 = a >= b ? a - b : b - a in
  let g2 = b >= c ? b - c : c - b in
  let g3 = g1 > g2 ? g1 : g2 in
  (g1 * 7 + g2 * 11 + g3 * 13 + n) % 2147483647;
