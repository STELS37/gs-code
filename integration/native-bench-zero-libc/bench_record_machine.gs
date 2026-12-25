// Pure-GS Zero-Libc Benchmark: record-machine (record frame encode/verify state machine)
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_record_machine(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let r0 = (seed >= 0 ? seed : 0) % 1073741824 in
  let tag1 = (n * 5 + r0) % 1024 in
  let off1 = (r0 + tag1 * 16) % 1048576 in
  let st1 = (tag1 * 97 + off1 * 3 + 92001) % 2147483647 in
  let tag2 = (st1 + n * 7) % 1024 in
  let off2 = (off1 + tag2 * 24 + 64) % 1048576 in
  let st2 = (st1 * 31 + tag2 * 13 + off2) % 2147483647 in
  let ok = off2 >= off1 ? 1 : 0 in
  let st3 = (st2 + ok * 65537 + n * 19) % 2147483647 in
  st3;
