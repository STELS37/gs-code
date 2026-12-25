// Pure-GS Zero-Libc Benchmark: state_evidence (digest chain & witness length)
// Source: scripts/benchmark-native-state-evidence.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_state_evidence(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let depth = 2 + ((n + s * 3) % 32) in
  let h0 = ((n * 2654435761) % 2147483647) in
  let h1 = ((h0 + s * 40503 + depth * 997) % 2147483647) in
  (depth * 23 + (h0 % 65521) * 5 + (h1 % 65521) * 7 + n) % 2147483647;
