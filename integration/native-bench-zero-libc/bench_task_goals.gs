// Pure-GS Zero-Libc Benchmark: task_goals (DAG goal readiness & completion count)
// Source: scripts/benchmark-native-task-goals.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_task_goals(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let total = 10 + ((n + s * 7) % 200) in
  let done = (total * 2) / 3 in
  let ready = (total - done) / 2 + 1 in
  let blocked = total >= done + ready ? total - done - ready : 0 in
  (total * 3 + done * 7 + ready * 11 + blocked * 19 + n) % 2147483647;
