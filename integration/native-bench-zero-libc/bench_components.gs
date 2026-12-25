// Pure-GS Zero-Libc Benchmark: components (component tree dirty-flag propagation)
// Source: scripts/benchmark-native-components.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_components(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let total = 20 + ((n * 3 + s * 2) % 400) in
  let dirty = 1 + ((n + s) % (total / 2)) in
  let clean = total - dirty in
  let ops = dirty * 4 + clean / 4 in
  (total * 2 + dirty * 11 + clean * 3 + ops * 7 + n) % 2147483647;
