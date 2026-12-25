// Pure-GS Zero-Libc Benchmark: datetime (civil epoch day & leap-year math)
// Source: scripts/benchmark-native-datetime.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_datetime(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let year = 1970 + ((n + s) % 200) in
  let month = 1 + ((n * 3 + s) % 12) in
  let day = 1 + ((n * 5 + s) % 28) in
  let leap = ((year % 4 == 0 && year % 100 != 0) || year % 400 == 0) ? 1 : 0 in
  let y_prev = year - 1 in
  let leap_days = (y_prev / 4) - (y_prev / 100) + (y_prev / 400) - 477 in
  let days_y = (year - 1970) * 365 + leap_days in
  let days_m = (month - 1) * 30 + (month > 2 ? leap - 1 : 0) in
  let epoch_day = days_y + days_m + (day - 1) in
  let dow = (epoch_day + 4) % 7 in
  (epoch_day * 17 + dow * 31 + leap * 97 + n) % 2147483647;
