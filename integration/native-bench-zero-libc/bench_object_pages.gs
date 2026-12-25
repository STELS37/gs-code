// Pure-GS Zero-Libc Benchmark: object_pages (4KB page packing & residency check)
// Source: scripts/benchmark-native-object-pages.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_object_pages(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let obj_sz = 24 + ((n * 7 + s * 5) % 256) in
  let obj_cnt = 16 + ((n * 3 + s) % 512) in
  let total = obj_sz * obj_cnt in
  let pages = (total + 4095) / 4096 in
  let slack = pages * 4096 - total in
  (total * 3 + pages * 19 + slack * 7 + n) % 2147483647;
