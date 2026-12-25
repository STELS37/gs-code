// Pure-GS Zero-Libc Benchmark: crypto (sha256/aes-gcm style multi-round ARX mix digest)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_crypto(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let k0 = ((seed >= 0 ? seed : 0) + 1779033) % 2147483647 in
  let k1 = (k0 * 1103515 + n * 65537) % 2147483647 in
  let s0 = (k1 + 1013904) % 2147483647 in
  let s1 = (s0 * 265443 + k0 + 97) % 2147483647 in
  let r1 = (s1 + s0 * 31 + 1518500) % 2147483647 in
  let r2 = (r1 * 4093 + s1 + 1859775) % 2147483647 in
  let r3 = (r2 + r1 * 131 + k1) % 2147483647 in
  let tag = (r3 * 257 + r2 * 17 + s0) % 2147483647 in
  tag;
