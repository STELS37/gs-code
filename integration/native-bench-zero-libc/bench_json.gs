// Pure-GS Zero-Libc Benchmark: json (token scan, nesting depth & value checksum)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_json(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = (seed >= 0 ? seed : 0) % 1048576 in
  let open_obj = 1 + (n % 8) in
  let kv_pairs = 2 + ((n * 5 + s) % 64) in
  let arrays = (n + s) % 6 in
  let depth = open_obj + (arrays > 0 ? 1 : 0) in
  let balanced = depth <= 32 ? 1 : 0 in
  let tokens = open_obj * 2 + kv_pairs * 4 + arrays * 2 in
  let h1 = (tokens * 257 + kv_pairs * 31 + s) % 2147483647 in
  (h1 + depth * 1009 + balanced * 97) % 2147483647;
