// Pure-GS Zero-Libc Benchmark: tensor (quantized dot-product tile accumulate kernel)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = (seed >= 0 ? seed : 0) % 256 in
  let a0 = (n + s) % 127 in
  let b0 = (n * 3 + s) % 127 in
  let a1 = (a0 * 5 + 7) % 127 in
  let b1 = (b0 * 7 + 3) % 127 in
  let a2 = (a1 * 11 + 13) % 127 in
  let b2 = (b1 * 13 + 11) % 127 in
  let a3 = (a2 * 17 + 19) % 127 in
  let b3 = (b2 * 19 + 17) % 127 in
  let dot = a0 * b0 + a1 * b1 + a2 * b2 + a3 * b3 in
  let acc = (dot * 64 + (n % 256) * dot) % 2147483647 in
  acc;
