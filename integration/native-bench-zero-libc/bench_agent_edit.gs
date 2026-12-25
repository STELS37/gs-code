// Pure-GS Zero-Libc Benchmark: agent_edit (hunk span diff & patch byte delta)
// Source: scripts/benchmark-native-agent-edit.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_agent_edit(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let lines = 40 + ((n * 3 + s * 7) % 1000) in
  let added = 2 + ((n + s) % 64) in
  let deleted = 1 + ((n * 2 + s) % 32) in
  let next_lines = lines + added - deleted in
  (lines * 2 + added * 11 + deleted * 13 + next_lines * 5 + n) % 2147483647;
