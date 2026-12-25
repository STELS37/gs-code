// Pure-GS Zero-Libc Benchmark: context (lexical scope lookup depth & hash)
// Source: scripts/benchmark-native-context.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_context(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let depth = 1 + ((n + s * 3) % 24) in
  let bindings = 8 + ((n * 5 + s) % 128) in
  let probes = depth * 3 + (bindings % 17) in
  (depth * 29 + bindings * 5 + probes * 11 + n) % 2147483647;
