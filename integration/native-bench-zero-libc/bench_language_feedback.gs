// Pure-GS Zero-Libc Benchmark: language_feedback (diagnostic span ranking score)
// Source: scripts/benchmark-native-language-feedback.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_language_feedback(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let diags = 1 + ((n + s * 3) % 64) in
  let errs = diags / 3 in
  let warns = diags - errs in
  let score = errs * 17 + warns * 5 in
  (diags * 7 + errs * 23 + warns * 3 + score * 11 + n) % 2147483647;
