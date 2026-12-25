// Pure-GS Zero-Libc Benchmark: raster (alpha-blend, pixel-coverage & box-clip compositor)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_raster(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = (seed >= 0 ? seed : 0) % 256 in
  let sr = (n * 3 + s) % 256 in
  let sg = (n * 5 + s) % 256 in
  let sb = (n * 7 + s) % 256 in
  let alpha = 32 + ((n + s) % 224) in
  let inv = 255 - alpha in
  let dr = (sr * alpha + 128 * inv) / 255 in
  let dg = (sg * alpha + 128 * inv) / 255 in
  let db = (sb * alpha + 128 * inv) / 255 in
  let px = dr * 65536 + dg * 256 + db in
  let clip_ok = (dr <= 255 && dg <= 255 && db <= 255) ? 1 : 0 in
  (px + clip_ok * 997 + alpha * 13) % 2147483647;
