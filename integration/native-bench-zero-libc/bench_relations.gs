// Pure-GS Zero-Libc Benchmark: relations (relational join/select cardinality digest)
// Source: scripts/benchmark-native-relations.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_relations(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let a0 = (n + s) % 16 in
  let a1 = (n * 3 + s) % 16 in
  let b0 = (n * 5 + s) % 16 in
  let b1 = (n * 7 + s) % 16 in
  let m00 = (a0 == b0) ? 1 : 0 in
  let m01 = (a0 == b1) ? 1 : 0 in
  let m10 = (a1 == b0) ? 1 : 0 in
  let m11 = (a1 == b1) ? 1 : 0 in
  let matches = m00 + m01 + m10 + m11 in
  let hash_a = (a0 * 31 + a1) % 65536 in
  let hash_b = (b0 * 31 + b1) % 65536 in
  let est_rows = (n % 256) * (matches + 1) in
  (est_rows * 13 + hash_a * 7 + hash_b * 11 + n) % 2147483647;
