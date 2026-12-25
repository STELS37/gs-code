// Pure-GS Zero-Libc Benchmark: tensor_decoder (decode step memory & FLOP count)
// Source: scripts/benchmark-native-tensor-decoder.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_decoder(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let layers = 4 + ((n + s) % 24) in
  let dim = 64 + ((n * 4 + s * 2) % 512) in
  let flops = layers * dim * 8 in
  (layers * 29 + dim * 5 + (flops % 65521) * 7 + n) % 2147483647;
