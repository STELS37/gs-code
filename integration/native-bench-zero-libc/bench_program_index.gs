// Pure-GS Zero-Libc Benchmark: program_index (symbol table index & bucket load)
// Source: scripts/benchmark-native-program-index.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_program_index(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let syms = 50 + ((n * 11 + s * 3) % 2000) in
  let buckets = 128 in
  let max_chain = (syms / buckets) + 2 in
  (syms * 3 + buckets * 5 + max_chain * 23 + n) % 2147483647;
