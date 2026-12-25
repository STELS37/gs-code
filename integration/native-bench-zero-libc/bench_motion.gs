// Pure-GS Zero-Libc Benchmark: motion (fixed-point spring/ease interpolation)
// Source: scripts/benchmark-native-motion.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_motion(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let target = 10000 + ((n + s) % 5000) in
  let pos0 = (s * 17) % 4000 in
  let vel0 = (n * 13) % 500 in
  let k = 120 in
  let damp = 80 in
  let f1 = (target - pos0) * k / 1000 - vel0 * damp / 1000 in
  let vel1 = vel0 + f1 in
  let pos1 = pos0 + vel1 in
  let f2 = (target - pos1) * k / 1000 - vel1 * damp / 1000 in
  let vel2 = vel1 + f2 in
  let pos2 = pos1 + vel2 in
  let t = (n + s) % 1000 in
  let smooth = (t * t * (3000 - 2 * t)) / 1000000 in
  (pos2 * 3 + (vel2 >= 0 ? vel2 : 0 - vel2) * 7 + smooth * 13 + n) % 2147483647;
