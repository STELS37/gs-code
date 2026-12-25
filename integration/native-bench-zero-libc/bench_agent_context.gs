// Pure-GS Zero-Libc Benchmark: agent_context (context window packing & retention score)
// Source: scripts/benchmark-native-agent-context.mjs
// Inputs: iters:int, seed:int -> deterministic i64 checksum
fn bench_agent_context(iters:int, seed:int) -> int =
  let n = iters > 0 ? iters : 1 in
  let s = seed >= 0 ? seed : 0 in
  let budget = 4096 + ((n * 8 + s * 4) % 8192) in
  let sys_tok = 512 + ((n + s) % 512) in
  let hist_tok = (budget * 3) / 5 in
  let free_tok = budget >= sys_tok + hist_tok ? budget - sys_tok - hist_tok : 0 in
  (budget + sys_tok * 3 + hist_tok * 5 + free_tok * 7 + n) % 2147483647;
