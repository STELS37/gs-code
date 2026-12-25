// Pure-GS Zero-Libc Benchmark: affine_fold (composed 2D affine matrix fold)
// Source: scripts/benchmark-native-affine-fold.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_affine_fold(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let a1 = 1 + ((n + s) % 31) in
  let b1 = (n * 2 + s) % 17 in
  let c1 = (n + s * 3) % 19 in
  let d1 = 1 + ((n * 3 + s) % 29) in
  let a2 = 1 + ((n * 5 + s) % 23) in
  let b2 = (n * 7 + s * 2) % 13 in
  let a = a1 * a2 + b1 * c1 in
  let b = a1 * b2 + b1 * d1 in
  let c = c1 * a2 + d1 * c1 in
  let d = c1 * b2 + d1 * d1 in
  (a * 3 + b * 5 + c * 7 + d * 11 + n) % 2147483647;
