// Pure-GS Zero-Libc Benchmark: arithmetic_opt (algebraic folding & strength reduction)
// Source: scripts/benchmark-native-arithmetic-opt.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_arithmetic_opt(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let x = (n * 7 + s * 3) % 4096 in
  let y = (n * 11 + s * 5) % 2048 in
  let folded = (x * 8) + (y * 4) + (x / 2) in
  let strength = ((x + y) * 16) - (x * 3) in
  let dead = (folded + strength) % 65535 in
  (dead * 13 + folded * 3 + strength + n) % 2147483647;
