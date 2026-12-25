// Pure-GS Zero-Libc Benchmark: vector_fold (dot product & L1 norm fold)
// Source: scripts/benchmark-native-vector-fold.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_vector_fold(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let x1 = (n * 3 + s) % 512 in
  let y1 = (n * 5 + s * 2) % 512 in
  let z1 = (n * 7 + s * 3) % 512 in
  let x2 = (n * 11 + s * 5) % 512 in
  let y2 = (n * 13 + s * 7) % 512 in
  let z2 = (n * 17 + s * 11) % 512 in
  let dot = x1 * x2 + y1 * y2 + z1 * z2 in
  let l1 = (x1 + x2) + (y1 + y2) + (z1 + z2) in
  (dot * 3 + l1 * 17 + n) % 2147483647;
