// Pure-GS Zero-Libc Benchmark: validation (resident immutable IR validation sweep)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_validation(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = (seed >= 0 ? seed : 0) % 2147483647 in
  let nodes = (n % 4096) + 16 in
  let edges = nodes * 2 + (s % 16) in
  let ok_nodes = (nodes >= 16 && nodes <= 4112) ? 1 : 0 in
  let ok_edges = (edges >= nodes && edges <= nodes * 4) ? 1 : 0 in
  let h1 = (nodes * 4093 + edges * 131 + s) % 2147483647 in
  let h2 = (h1 * 257 + ok_nodes * 19 + ok_edges * 23) % 2147483647 in
  (h2 + (ok_nodes + ok_edges) * 65521) % 2147483647;
