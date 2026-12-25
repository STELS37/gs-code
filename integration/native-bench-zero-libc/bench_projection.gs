// Pure-GS Zero-Libc Benchmark: projection (columnar record projection & sum)
// Source: scripts/benchmark-native-projection.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_projection(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let r0 = (n * 11 + s) % 10000 in
  let r1 = (n * 17 + s * 3) % 10000 in
  let r2 = (n * 23 + s * 5) % 10000 in
  let r3 = (n * 29 + s * 7) % 10000 in
  let keep0 = (r0 % 2 == 0) ? r0 : 0 in
  let keep1 = (r1 % 3 != 0) ? r1 : 0 in
  let keep2 = (r2 % 5 != 0) ? r2 : 0 in
  let keep3 = (r3 > 2000) ? r3 : 0 in
  let proj_sum = keep0 + keep1 + keep2 + keep3 in
  let count = (keep0 > 0 ? 1 : 0) + (keep1 > 0 ? 1 : 0) + (keep2 > 0 ? 1 : 0) + (keep3 > 0 ? 1 : 0) in
  let avg = count > 0 ? proj_sum / count : 0 in
  (proj_sum * 3 + avg * 7 + count * 101 + n) % 2147483647;
