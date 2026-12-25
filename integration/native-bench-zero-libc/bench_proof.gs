// Pure-GS Zero-Libc Benchmark: proof (obligation memo-cache hit/miss verification)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_proof(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let k0 = ((seed >= 0 ? seed : 0) * 131 + n) % 2147483647 in
  let slot1 = k0 % 64 in
  let hit1 = (slot1 < 48) ? 1 : 0 in
  let c1 = hit1 == 1 ? (k0 + 7) : ((k0 * 31 + 19) % 2147483647) in
  let slot2 = (c1 + n) % 64 in
  let hit2 = (slot2 < 48) ? 1 : 0 in
  let c2 = hit2 == 1 ? (c1 + 11) : ((c1 * 37 + 23) % 2147483647) in
  let verified = (c1 >= 0 && c2 >= 0) ? 1 : 0 in
  (c2 + (hit1 + hit2) * 1009 + verified * 17) % 2147483647;
