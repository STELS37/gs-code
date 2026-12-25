// Pure-GS Zero-Libc Benchmark: llama2c (compact transformer matvec FLOP accounting)
// Source: scripts/benchmark-native-llama2c.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_llama2c(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let dim = 64 + ((n + s * 2) % 256) in
  let heads = 4 + ((n + s) % 8) in
  let kv_mul = dim * heads in
  let ff = dim * 3 in
  (dim * 5 + heads * 17 + kv_mul * 3 + ff * 7 + n) % 2147483647;
