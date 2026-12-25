// Pure-GS Zero-Libc Benchmark: owned_sequence (linear owned buffer growth & checksum)
// Source: scripts/benchmark-native-owned-sequence.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_owned_sequence(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let len = 8 + ((n + s * 5) % 256) in
  let cap = len <= 16 ? 16 : (len <= 64 ? 64 : (len <= 128 ? 128 : 256)) in
  let head = (n * 11 + s * 3) % 65521 in
  let tail = (head + len * 37) % 65521 in
  let sum = (len * (head + tail)) / 2 in
  (cap * 5 + len * 7 + (sum % 65521) * 11 + n) % 2147483647;
