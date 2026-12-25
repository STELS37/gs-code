// Pure-GS Zero-Libc Benchmark: formula_claims (constraint claim hash & validity)
// Source: scripts/benchmark-native-formula-claims.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_formula_claims(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let claims = 6 + ((n * 3 + s * 5) % 256) in
  let verified = (claims * 5) / 6 in
  let pending = claims - verified in
  let weight = verified * 13 + pending * 29 in
  (claims * 3 + verified * 7 + pending * 19 + weight + n) % 2147483647;
