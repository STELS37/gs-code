// Pure-GS Zero-Libc Benchmark: shared_expressions (DAG CSE deduplication score)
// Source: scripts/benchmark-native-shared-expressions.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_shared_expressions(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let x = (n * 7 + s * 11) % 7919 in
  let y = (n * 13 + s * 5) % 7919 in
  let sub1 = (x * 31 + y) % 65537 in
  let sub2 = (sub1 * 17 + x) % 65537 in
  let reuse = sub1 + sub2 + (sub1 % 97) + (sub2 % 89) in
  (sub1 * 3 + sub2 * 5 + reuse * 7 + n) % 2147483647;
