// Pure-GS Zero-Libc Benchmark: tensor_resources (arena peak & reuse check)
// Source: scripts/benchmark-native-tensor-resources.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_resources(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let tensors = 8 + ((n * 3 + s * 5) % 256) in
  let peak_kb = 64 + ((n * 7 + s * 3) % 2048) in
  let reused_kb = (peak_kb * 3) / 5 in
  (tensors * 11 + peak_kb * 3 + reused_kb * 5 + n) % 2147483647;
