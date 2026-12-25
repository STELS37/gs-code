// Pure-GS Zero-Libc Benchmark: dns (label length-prefix encode & query checksum)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_dns(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let txid = (seed >= 0 ? seed : 0) % 65536 in
  let l1 = 3 + (n % 12) in
  let l2 = 4 + ((n + txid) % 16) in
  let l3 = 2 + ((n * 3) % 6) in
  let wire_len = 12 + (1 + l1) + (1 + l2) + (1 + l3) + 1 + 4 in
  let valid = (l1 <= 63 && l2 <= 63 && l3 <= 63 && wire_len <= 512) ? 1 : 0 in
  let qhash = (txid * 4093 + l1 * 131 + l2 * 31 + l3 * 7) % 2147483647 in
  (qhash + wire_len * 257 + valid * 65521) % 2147483647;
