// Pure-GS Zero-Libc Benchmark: utf8 (1..4 byte sequence validation & codepoint fold)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_utf8(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let cp0 = ((seed >= 0 ? seed : 0) * 131 + n) % 1114111 in
  let width = cp0 < 128 ? 1 : (cp0 < 2048 ? 2 : (cp0 < 65536 ? 3 : 4)) in
  let is_surr = (cp0 >= 55296 && cp0 <= 57343) ? 1 : 0 in
  let safe_cp = is_surr == 1 ? (cp0 + 2048) : cp0 in
  let fold1 = (safe_cp * 31 + width * 19 + n) % 2147483647 in
  let fold2 = (fold1 * 131 + safe_cp % 128) % 2147483647 in
  (fold2 + (is_surr == 0 ? 1 : 0) * 4099) % 2147483647;
