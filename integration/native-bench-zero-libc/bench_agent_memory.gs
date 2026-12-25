// Pure-GS Zero-Libc Benchmark: agent_memory (slot eviction & recency decay score)
// Source: scripts/benchmark-native-agent-memory.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_agent_memory(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let entries = 16 + ((n + s * 5) % 512) in
  let hits = (entries * 7) / 10 in
  let evicted = entries / 8 in
  let retained = entries - evicted in
  (entries * 3 + hits * 11 + evicted * 17 + retained * 5 + n) % 2147483647;
