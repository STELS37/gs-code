// Pure-GS Zero-Libc Benchmark: language_memo (packrat memo table hit ratio)
// Source: scripts/benchmark-native-language-memo.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_language_memo(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let calls = 64 + ((n * 9 + s * 5) % 2048) in
  let memo_hits = (calls * 4) / 5 in
  let misses = calls - memo_hits in
  (calls * 2 + memo_hits * 7 + misses * 19 + n) % 2147483647;
