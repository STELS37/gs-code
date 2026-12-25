// Pure-GS Zero-Libc Benchmark: tensor_qwen4_wide (wide hidden-dim q4 tile score)
// Source: scripts/benchmark-native-tensor-qwen4-wide.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_qwen4_wide(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let hidden = 256 + ((n * 8 + s * 4) % 2048) in
  let tiles = (hidden + 63) / 64 in
  let packed = tiles * 36 in
  (hidden * 2 + tiles * 17 + packed * 5 + n) % 2147483647;
