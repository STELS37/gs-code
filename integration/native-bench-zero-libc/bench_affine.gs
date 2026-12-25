// Pure-GS Zero-Libc Benchmark: affine (2D affine transform & determinant check)
// Source: scripts/benchmark-native-affine.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_affine(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let a = 1 + ((s + n) % 97) in
  let b = (s * 3 + n) % 53 in
  let c = (s * 5 + n * 2) % 41 in
  let d = 1 + ((s * 7 + n) % 89) in
  let tx = (n * 11 + s) % 1000 in
  let ty = (n * 13 + s * 2) % 1000 in
  let px = (n * 17 + s) % 500 in
  let py = (n * 19 + s) % 500 in
  let x1 = a * px + b * py + tx in
  let y1 = c * px + d * py + ty in
  let det = a * d - b * c in
  let abs_det = det >= 0 ? det : 0 - det in
  (x1 * 3 + y1 * 5 + abs_det * 7 + n) % 2147483647;
