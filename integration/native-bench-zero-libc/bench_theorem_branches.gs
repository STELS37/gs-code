// Pure-GS Zero-Libc Benchmark: theorem_branches (proof search branch pruning)
// Source: scripts/benchmark-native-theorem-branches.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_theorem_branches(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let branches = 4 + ((n * 3 + s * 7) % 128) in
  let pruned = (branches * 5) / 8 in
  let open = branches - pruned in
  (branches * 3 + pruned * 11 + open * 19 + n) % 2147483647;
