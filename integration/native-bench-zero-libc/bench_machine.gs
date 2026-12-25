// Pure-GS Zero-Libc Benchmark: machine (ALU / register dispatch kernel)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_machine(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let x0 = (seed >= 0 ? seed : 0) % 2147483647 in
  let x1 = (x0 * 1103515 + 12345 + n * 17) % 2147483647 in
  let op1 = (x1 % 4) == 0 ? (x1 * 3 + 7) : (x1 + n * 13) in
  let x2 = (op1 * 65537 + x1 + 97) % 2147483647 in
  let op2 = (x2 % 4) == 1 ? (x2 * 5 + 11) : (x2 + x0 * 19) in
  let x3 = (op2 * 257 + x2 + 31) % 2147483647 in
  let x4 = (x3 + x2 * 7 + x1 * 3 + n) % 2147483647 in
  let x5 = (x4 * 131 + x3 + 53) % 2147483647 in
  (x5 + x4 + x3) % 2147483647;
