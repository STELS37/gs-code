// Pure-GS Zero-Libc Benchmark: tensor_moe (top-k expert routing balance)
// Source: scripts/benchmark-native-tensor-moe.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_moe(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let experts = 8 + ((n + s) % 16) in
  let topk = 2 in
  let tokens = 16 + ((n * 5 + s * 3) % 256) in
  let routed = tokens * topk in
  let per_exp = (routed + experts - 1) / experts in
  (experts * 17 + tokens * 3 + routed * 5 + per_exp * 11 + n) % 2147483647;
