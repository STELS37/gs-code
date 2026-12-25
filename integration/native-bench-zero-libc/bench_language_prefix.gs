// Pure-GS Zero-Libc Benchmark: language_prefix (longest common prefix cache match)
// Source: scripts/benchmark-native-language-prefix.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_language_prefix(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let len = 64 + ((n * 5 + s * 7) % 4096) in
  let lcp = (len * 5) / 8 in
  let tail = len - lcp in
  (len * 3 + lcp * 11 + tail * 13 + n) % 2147483647;
