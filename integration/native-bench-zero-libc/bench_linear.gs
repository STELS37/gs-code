// Pure-GS Zero-Libc Benchmark: linear (linear-state obligation transition & conservation)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_linear(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let total = 1000000 + ((seed >= 0 ? seed : 0) % 100000) in
  let delta1 = (n * 17) % 50000 in
  let a1 = total - delta1 in
  let b1 = delta1 in
  let cons1 = (a1 + b1) == total ? 1 : 0 in
  let delta2 = (n * 29 + b1) % 40000 in
  let a2 = a1 - delta2 in
  let b2 = b1 + delta2 in
  let cons2 = (a2 + b2) == total ? 1 : 0 in
  let cons_ok = (cons1 == 1 && cons2 == 1) ? 1 : 0 in
  (a2 * 3 + b2 * 7 + cons_ok * 997 + n) % 2147483647;
