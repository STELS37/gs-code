// Pure-GS Zero-Libc Benchmark: work (work-stealing deque push/pop throughput)
// Source: scripts/benchmark-native-work.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_work(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let jobs = 32 + ((n * 7 + s * 5) % 2048) in
  let workers = 2 + ((n + s) % 16) in
  let steals = jobs / (workers * 3) in
  let local = jobs >= steals ? jobs - steals : 0 in
  (jobs * 2 + workers * 23 + steals * 13 + local * 3 + n) % 2147483647;
