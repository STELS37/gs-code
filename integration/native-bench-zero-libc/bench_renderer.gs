// Pure-GS Zero-Libc Benchmark: renderer (alpha blend & packed RGB pixel step)
// Source: scripts/benchmark-native-renderer.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_renderer(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let a = (n * 11 + s) % 256 in
  let inv = 255 - a in
  let sr = (n * 3 + s) % 256 in
  let sg = (n * 5 + s * 2) % 256 in
  let sb = (n * 7 + s * 3) % 256 in
  let dr = (s * 13 + n) % 256 in
  let dg = (s * 17 + n * 2) % 256 in
  let db = (s * 19 + n * 3) % 256 in
  let or = (sr * a + dr * inv) / 255 in
  let og = (sg * a + dg * inv) / 255 in
  let ob = (sb * a + db * inv) / 255 in
  let packed = or * 65536 + og * 256 + ob in
  (packed * 3 + a * 17 + n) % 2147483647;
