// Pure-GS Zero-Libc Benchmark: persistent_sequence (structural sharing path cost)
// Source: scripts/benchmark-native-persistent-sequence.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_persistent_sequence(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let len = 32 + ((n * 5 + s * 3) % 2048) in
  let branch = 32 in
  let depth = len <= 32 ? 1 : (len <= 1024 ? 2 : 3) in
  let copied = depth * branch in
  let shared = len >= copied ? len - copied : 0 in
  (len * 3 + depth * 29 + copied * 7 + shared * 5 + n) % 2147483647;
