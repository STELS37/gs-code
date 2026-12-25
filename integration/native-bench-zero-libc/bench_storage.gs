// Pure-GS Zero-Libc Benchmark: storage (arena slab allocation / offset-index / reuse)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_storage(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let base = (seed >= 0 ? seed : 0) % 65536 in
  let slab1 = 64 + (n % 256) * 8 in
  let cursor1 = base + slab1 in
  let slab2 = 128 + ((base + n) % 128) * 16 in
  let cursor2 = cursor1 + slab2 in
  let reuse1 = cursor2 > 4096 ? (cursor2 - slab1) : cursor2 in
  let idx1 = (reuse1 * 265443 + slab1 * 31) % 2147483647 in
  let idx2 = (idx1 + slab2 * 17 + cursor1 * 7 + n) % 2147483647 in
  let free_ok = reuse1 >= base ? 1 : 0 in
  (idx2 + free_ok * 4099) % 2147483647;
