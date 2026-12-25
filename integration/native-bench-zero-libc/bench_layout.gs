// Pure-GS Zero-Libc Benchmark: layout (flex/box row-column placement pass)
// Source: scripts/benchmark-native-layout.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_layout(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let avail = 800 + ((n + s) % 1200) in
  let gap = 4 + (s % 16) in
  let w0 = 100 + ((n * 3 + s) % 200) in
  let w1 = 120 + ((n * 5 + s) % 250) in
  let w2 = 80 + ((n * 7 + s) % 180) in
  let used = w0 + w1 + w2 + gap * 2 in
  let rem = avail > used ? avail - used : 0 in
  let share = rem / 3 in
  let x1 = w0 + share + gap in
  let x2 = x1 + w1 + share + gap in
  let overflow = used > avail ? used - avail : 0 in
  (x1 * 3 + x2 * 5 + share * 11 + overflow * 19 + n) % 2147483647;
