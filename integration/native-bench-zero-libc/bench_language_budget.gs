// Pure-GS Zero-Libc Benchmark: language_budget (token/byte quota accounting)
// Source: scripts/benchmark-native-language-budget.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_language_budget(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let cap = 2048 + ((n * 16 + s * 8) % 16384) in
  let used = 256 + ((n * 11 + s * 5) % (cap - 256)) in
  let rem = cap - used in
  let pct = (used * 100) / cap in
  (cap + used * 3 + rem * 5 + pct * 31 + n) % 2147483647;
