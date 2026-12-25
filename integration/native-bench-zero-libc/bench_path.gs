// Pure-GS Zero-Libc Benchmark: path (Manhattan/Chebyshev bounds & segment count)
// Source: scripts/benchmark-native-path.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_path(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let x0 = (s + n) % 500 in
  let y0 = (s * 3 + n) % 500 in
  let x1 = (s * 5 + n * 7) % 1000 in
  let y1 = (s * 7 + n * 11) % 1000 in
  let x2 = (s * 11 + n * 13) % 1500 in
  let y2 = (s * 13 + n * 17) % 1500 in
  let dx1 = x1 >= x0 ? x1 - x0 : x0 - x1 in
  let dy1 = y1 >= y0 ? y1 - y0 : y0 - y1 in
  let dx2 = x2 >= x1 ? x2 - x1 : x1 - x2 in
  let dy2 = y2 >= y1 ? y2 - y1 : y1 - y2 in
  let minx = x0 < x1 ? (x0 < x2 ? x0 : x2) : (x1 < x2 ? x1 : x2) in
  let maxx = x0 > x1 ? (x0 > x2 ? x0 : x2) : (x1 > x2 ? x1 : x2) in
  let span = maxx - minx in
  ((dx1 + dy1 + dx2 + dy2) * 3 + span * 7 + n) % 2147483647;
