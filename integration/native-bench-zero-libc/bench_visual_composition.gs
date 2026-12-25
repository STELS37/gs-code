// Pure-GS Zero-Libc Benchmark: visual_composition (layer alpha-blend pass cost)
// Source: scripts/benchmark-native-visual-composition.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_visual_composition(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let layers = 2 + ((n + s) % 32) in
  let tile_px = 64 + ((n * 8 + s * 4) % 512) in
  let blend_ops = layers * tile_px in
  let opaque_skip = (blend_ops * 2) / 5 in
  (layers * 19 + tile_px * 3 + blend_ops * 5 + opaque_skip * 7 + n) % 2147483647;
