// Pure-GS Zero-Libc Benchmark: local_device_placement (NUMA/device placement cost)
// Source: scripts/benchmark-native-local-device-placement.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_local_device_placement(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let devs = 2 + ((n + s) % 8) in
  let tasks = 16 + ((n * 3 + s * 5) % 256) in
  let per_dev = (tasks + devs - 1) / devs in
  let xfer = (tasks / devs) * 3 in
  (devs * 19 + tasks * 3 + per_dev * 11 + xfer * 7 + n) % 2147483647;
