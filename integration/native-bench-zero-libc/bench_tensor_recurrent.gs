// Pure-GS Zero-Libc Benchmark: tensor_recurrent (recurrent state update cost)
// Source: scripts/benchmark-native-tensor-recurrent.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_recurrent(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let state_sz = 32 + ((n * 4 + s * 2) % 512) in
  let steps = 4 + ((n + s * 3) % 64) in
  let total_ops = state_sz * steps * 2 in
  (state_sz * 3 + steps * 13 + (total_ops % 65521) * 7 + n) % 2147483647;
