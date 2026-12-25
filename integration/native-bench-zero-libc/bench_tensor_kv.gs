// Pure-GS Zero-Libc Benchmark: tensor_kv (KV-cache slot bytes & reuse ratio)
// Source: scripts/benchmark-native-tensor-kv.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_kv(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let ctx = 64 + ((n * 8 + s * 4) % 2048) in
  let kv_heads = 2 + ((n + s) % 8) in
  let bytes_kb = (ctx * kv_heads * 2) / 16 in
  let reused = (bytes_kb * 3) / 4 in
  (ctx * 2 + kv_heads * 31 + bytes_kb * 5 + reused * 7 + n) % 2147483647;
