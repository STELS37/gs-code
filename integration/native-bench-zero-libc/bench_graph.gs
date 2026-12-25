// Pure-GS Zero-Libc Benchmark: graph (DAG degree/relaxation step digest)
// Source: scripts/benchmark-native-graph.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_graph(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let w01 = 1 + ((n + s) % 97) in
  let w02 = 1 + ((n * 2 + s * 3) % 89) in
  let w13 = 1 + ((n * 3 + s * 5) % 83) in
  let w23 = 1 + ((n * 5 + s * 7) % 79) in
  let d1 = w01 in
  let d2 = w02 in
  let p1 = d1 + w13 in
  let p2 = d2 + w23 in
  let d3 = p1 < p2 ? p1 : p2 in
  let edges = 4 + (n % 16) in
  let reach = (d1 + d2 + d3) * edges in
  (reach * 7 + d3 * 31 + n) % 2147483647;
