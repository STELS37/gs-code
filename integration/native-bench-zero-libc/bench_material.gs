// Pure-GS Zero-Libc Benchmark: material (BRDF integer shade evaluation)
// Source: scripts/benchmark-native-material.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_material(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let albedo = 32 + ((n * 3 + s) % 224) in
  let rough = 1 + ((n + s * 5) % 100) in
  let ndl = 10 + ((n * 7 + s * 3) % 90) in
  let spec = (ndl * (101 - rough)) / 100 in
  let shade = (albedo * ndl) / 100 + spec in
  (albedo * 2 + rough * 5 + ndl * 7 + shade * 13 + n) % 2147483647;
