// Pure-GS Zero-Libc Benchmark: journal_packing (compact WAL record packing ratio)
// Source: scripts/benchmark-native-journal-packing.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_journal_packing(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let recs = 10 + ((n + s * 3) % 500) in
  let raw_sz = recs * 64 in
  let hdr_sz = recs * 8 in
  let packed_sz = hdr_sz + ((raw_sz - hdr_sz) * 5) / 8 in
  let saved = raw_sz - packed_sz in
  (raw_sz * 2 + packed_sz * 3 + saved * 7 + recs * 13 + n) % 2147483647;
