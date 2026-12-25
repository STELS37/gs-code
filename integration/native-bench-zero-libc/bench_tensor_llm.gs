// Pure-GS Zero-Libc Benchmark: tensor_llm (prefill+decode throughput model)
// Source: scripts/benchmark-native-tensor-llm.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_llm(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let prompt = 32 + ((n * 3 + s * 5) % 512) in
  let gen = 8 + ((n + s * 2) % 128) in
  let total = prompt + gen in
  let cost = prompt * 2 + gen * 9 in
  (prompt * 3 + gen * 11 + total * 5 + cost * 7 + n) % 2147483647;
