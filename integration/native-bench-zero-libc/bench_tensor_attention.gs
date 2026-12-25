// Pure-GS Zero-Libc Benchmark: tensor_attention (Q*K^T scaled integer score)
// Source: scripts/benchmark-native-tensor-attention.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_attention(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let seq = 16 + ((n + s * 3) % 256) in
  let d_head = 32 + ((n * 2 + s) % 64) in
  let scores = (seq * seq) / 4 in
  let macs = scores * d_head in
  (seq * 7 + d_head * 13 + scores * 3 + (macs % 65521) * 5 + n) % 2147483647;
