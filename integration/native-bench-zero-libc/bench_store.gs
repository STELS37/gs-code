// Pure-GS Zero-Libc Benchmark: store (append-only edit-session delta chain & rolling digest)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_store(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let root0 = ((seed >= 0 ? seed : 0) + 14695981) % 2147483647 in
  let d1 = (root0 * 16777 + n * 41) % 2147483647 in
  let d2 = (d1 * 16777 + (n + 1) * 43) % 2147483647 in
  let d3 = (d2 * 16777 + (n + 2) * 47) % 2147483647 in
  let d4 = (d3 * 16777 + (n + 3) * 53) % 2147483647 in
  let ver = (n % 1024) + 4 in
  (d4 + d2 * 13 + ver * 97) % 2147483647;
