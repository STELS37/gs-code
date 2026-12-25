// Pure-GS Zero-Libc Benchmark: collaboration (concurrent merge & conflict accounting)
// Source: scripts/benchmark-native-collaboration.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_collaboration(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let agents = 2 + ((n + s) % 16) in
  let patches = agents * (3 + ((n * 2 + s) % 8)) in
  let conflicts = (patches + agents) / 9 in
  let merged = patches >= conflicts ? patches - conflicts : 0 in
  (agents * 13 + patches * 5 + conflicts * 23 + merged * 7 + n) % 2147483647;
