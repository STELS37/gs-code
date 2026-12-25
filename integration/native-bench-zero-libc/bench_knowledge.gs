// Pure-GS Zero-Libc Benchmark: knowledge (fact graph edge density & query score)
// Source: scripts/benchmark-native-knowledge.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_knowledge(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let facts = 32 + ((n * 5 + s * 3) % 1024) in
  let edges = facts * 2 + ((n + s) % 64) in
  let hits = (facts * 3) / 4 in
  (facts * 3 + edges * 5 + hits * 11 + n) % 2147483647;
