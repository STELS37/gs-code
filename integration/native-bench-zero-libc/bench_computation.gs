// Pure-GS Zero-Libc Benchmark: computation (DAG step schedule & critical path)
// Source: scripts/benchmark-native-computation.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_computation(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let steps = 10 + ((n * 7 + s * 3) % 512) in
  let width = 1 + ((n + s) % 16) in
  let layers = (steps + width - 1) / width in
  let work = steps * 3 + layers * 11 in
  (steps * 2 + width * 17 + layers * 13 + work * 5 + n) % 2147483647;
