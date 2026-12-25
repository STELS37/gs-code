// Pure-GS Zero-Libc Benchmark: repair (constraint delta & minimal-edit scoring)
// Source: scripts/benchmark-native-repair.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_repair(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let lo = 100 + (s % 200) in
  let hi = 900 + (s % 300) in
  let v0 = (n * 31 + s) % 1500 in
  let v1 = (n * 37 + s * 3) % 1500 in
  let r0 = v0 < lo ? lo : (v0 > hi ? hi : v0) in
  let r1 = v1 < lo ? lo : (v1 > hi ? hi : v1) in
  let e0 = v0 >= r0 ? v0 - r0 : r0 - v0 in
  let e1 = v1 >= r1 ? v1 - r1 : r1 - v1 in
  let total_edit = e0 + e1 in
  let ok0 = (r0 >= lo && r0 <= hi) ? 1 : 0 in
  let ok1 = (r1 >= lo && r1 <= hi) ? 1 : 0 in
  (total_edit * 7 + (ok0 + ok1) * 331 + r0 + r1 + n) % 2147483647;
