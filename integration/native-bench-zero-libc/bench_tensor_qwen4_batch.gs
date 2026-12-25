// Pure-GS Zero-Libc Benchmark: tensor_qwen4_batch (batched q4 matmul accounting)
// Source: scripts/benchmark-native-tensor-qwen4-batch.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_qwen4_batch(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let batch = 2 + ((n + s) % 16) in
  let m = 32 + ((n * 4 + s * 2) % 256) in
  let k = 64 + ((n * 2 + s * 4) % 256) in
  let work = batch * m * (k / 8) in
  (batch * 19 + m * 3 + k * 5 + (work % 65521) * 7 + n) % 2147483647;
