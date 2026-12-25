// Pure-GS Zero-Libc Benchmark: joint_repair (coupled constraint repair iteration cost)
// Source: scripts/benchmark-native-joint-repair.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_joint_repair(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let vars = 4 + ((n + s * 2) % 64) in
  let clauses = vars * (2 + ((n + s) % 4)) in
  let rounds = 1 + ((clauses + vars) % 12) in
  let cost = vars * rounds + clauses * 2 in
  (vars * 7 + clauses * 5 + rounds * 17 + cost * 3 + n) % 2147483647;
