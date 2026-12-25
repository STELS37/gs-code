// Pure-GS Zero-Libc Benchmark: tensor_qwen4 (single-vector q4 dot accounting)
// Source: scripts/benchmark-native-tensor-qwen4.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_qwen4(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let groups = 4 + ((n + s * 3) % 64) in
  let acc = groups * (1 + ((n * 7 + s * 5) % 127)) in
  let scale = 1 + ((n + s) % 15) in
  let out = acc * scale in
  (groups * 11 + acc * 3 + scale * 17 + (out % 65521) * 5 + n) % 2147483647;
