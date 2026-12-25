// Pure-GS Zero-Libc Benchmark: theorems (algebraic law & congruence verification)
// Source: scripts/benchmark-native-theorems.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_theorems(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let x = (n * 7 + s) % 997 in
  let y = (n * 11 + s * 3) % 997 in
  let z = (n * 13 + s * 5) % 997 in
  let lhs_d = x * (y + z) in
  let rhs_d = x * y + x * z in
  let ok_d = (lhs_d == rhs_d) ? 1 : 0 in
  let lhs_a = (x + y) + z in
  let rhs_a = x + (y + z) in
  let ok_a = (lhs_a == rhs_a) ? 1 : 0 in
  let lhs_c = (x * y) % 997 in
  let rhs_c = (y * x) % 997 in
  let ok_c = (lhs_c == rhs_c) ? 1 : 0 in
  let verified = ok_d + ok_a + ok_c in
  (verified * 1009 + lhs_d * 3 + lhs_c * 7 + n) % 2147483647;
