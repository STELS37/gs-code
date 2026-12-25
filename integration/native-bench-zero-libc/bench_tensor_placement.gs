// Pure-GS Zero-Libc Benchmark: tensor_placement (shard placement & comm bytes)
// Source: scripts/benchmark-native-tensor-placement.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_placement(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let shards = 2 + ((n + s) % 8) in
  let size_kb = 128 + ((n * 12 + s * 4) % 4096) in
  let local = size_kb / shards in
  let comm = (shards - 1) * local in
  (shards * 23 + size_kb * 2 + local * 5 + comm * 3 + n) % 2147483647;
