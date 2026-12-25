// Pure-GS Zero-Libc Benchmark: behavior_impact (transitive callee fanout & risk)
// Source: scripts/benchmark-native-behavior-impact.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_behavior_impact(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let nodes = 12 + ((n * 5 + s) % 300) in
  let fanout = 1 + ((n + s * 3) % 7) in
  let touched = nodes * fanout in
  let critical = touched / 5 in
  (nodes * 3 + fanout * 19 + touched * 5 + critical * 11 + n) % 2147483647;
