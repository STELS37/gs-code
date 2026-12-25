// Pure-GS Zero-Libc Benchmark: vector (3D dot/cross/squared-norm kernel)
// Source: scripts/benchmark-native-vector.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_vector(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let ax = (n * 3 + s) % 1000 in
  let ay = (n * 5 + s * 2) % 1000 in
  let az = (n * 7 + s * 3) % 1000 in
  let bx = (n * 11 + s * 5) % 1000 in
  let by = (n * 13 + s * 7) % 1000 in
  let bz = (n * 17 + s) % 1000 in
  let dot = ax * bx + ay * by + az * bz in
  let cx = ay * bz - az * by in
  let cy = az * bx - ax * bz in
  let cz = ax * by - ay * bx in
  let norm_a = ax * ax + ay * ay + az * az in
  let sum_c = (cx >= 0 ? cx : 0 - cx) + (cy >= 0 ? cy : 0 - cy) + (cz >= 0 ? cz : 0 - cz) in
  (dot + norm_a + sum_c + n) % 2147483647;
