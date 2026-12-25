// Pure-GS Zero-Libc Benchmark: presentation (frame pacing & damage-rect area)
// Source: scripts/benchmark-native-presentation.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_presentation(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let w = 64 + ((n * 11 + s * 3) % 1920) in
  let h = 48 + ((n * 7 + s * 5) % 1080) in
  let area = (w * h) / 64 in
  let budget_us = 16667 in
  let slack = budget_us >= (area / 4) ? budget_us - (area / 4) : 0 in
  (w * 2 + h * 3 + area * 5 + slack + n) % 2147483647;
