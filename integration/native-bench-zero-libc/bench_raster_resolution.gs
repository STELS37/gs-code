// Pure-GS Zero-Libc Benchmark: raster_resolution (mipmap level & pixel count)
// Source: scripts/benchmark-native-raster-resolution.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_raster_resolution(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let base_w = 128 + ((n * 16 + s * 8) % 2048) in
  let base_h = 128 + ((n * 12 + s * 4) % 1024) in
  let l0 = (base_w * base_h) / 16 in
  let l1 = l0 / 4 in
  let l2 = l1 / 4 in
  (l0 + l1 * 3 + l2 * 7 + base_w + base_h + n) % 2147483647;
