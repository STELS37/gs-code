// Pure-GS Zero-Libc Benchmark: http (request-line, header & content-length framing)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_http(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = (seed >= 0 ? seed : 0) % 1048576 in
  let method_code = (n + s) % 4 in
  let path_len = 1 + ((n * 7 + s) % 128) in
  let hdr_count = 2 + (n % 16) in
  let body_len = ((n * 13 + s * 3) % 65536) in
  let total_bytes = 18 + path_len + hdr_count * 24 + body_len in
  let status = (method_code == 3 && body_len == 0) ? 400 : 200 in
  let h1 = (total_bytes * 131 + status * 97 + path_len) % 2147483647 in
  (h1 + hdr_count * 4099 + method_code * 17) % 2147483647;
