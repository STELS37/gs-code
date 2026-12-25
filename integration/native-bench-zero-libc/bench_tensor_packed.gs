// Pure-GS Zero-Libc Benchmark: tensor_packed (quantized 4-bit packing density)
// Source: scripts/benchmark-native-tensor-packed.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_tensor_packed(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let elems = 64 + ((n * 16 + s * 8) % 4096) in
  let fp16_bytes = elems * 2 in
  let q4_bytes = (elems / 2) + (elems / 32) * 2 in
  let saved = fp16_bytes >= q4_bytes ? fp16_bytes - q4_bytes : 0 in
  (elems + fp16_bytes * 2 + q4_bytes * 5 + saved * 3 + n) % 2147483647;
