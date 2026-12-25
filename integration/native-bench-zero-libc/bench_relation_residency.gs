// Pure-GS Zero-Libc Benchmark: relation_residency (hot relation cache residency)
// Source: scripts/benchmark-native-relation-residency.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_relation_residency(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let cap = 256 + ((n * 8 + s * 4) % 2048) in
  let resident = 64 + ((n * 5 + s * 3) % (cap - 64)) in
  let cold = cap - resident in
  let ratio = (resident * 100) / cap in
  (cap + resident * 5 + cold * 3 + ratio * 19 + n) % 2147483647;
