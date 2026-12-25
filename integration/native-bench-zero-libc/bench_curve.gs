// Pure-GS Zero-Libc Benchmark: curve (quadratic & cubic Bezier integer eval)
// Source: scripts/benchmark-native-curve.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_curve(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let t = (n * 7 + s * 13) % 1024 in
  let u = 1024 - t in
  let p0 = (s + 100) % 500 in
  let p1 = (s * 3 + n) % 900 in
  let p2 = (s * 5 + n * 2) % 900 in
  let p3 = (s * 7 + 250) % 500 in
  let q = (u * u * p0 + 2 * u * t * p1 + t * t * p2) / 1048576 in
  let c0 = u * u * u * p0 in
  let c1 = 3 * u * u * t * p1 in
  let c2 = 3 * u * t * t * p2 in
  let c3 = t * t * t * p3 in
  let cb = (c0 + c1 + c2 + c3) / 1073741824 in
  (q * 31 + cb * 17 + t * 3 + n) % 2147483647;
