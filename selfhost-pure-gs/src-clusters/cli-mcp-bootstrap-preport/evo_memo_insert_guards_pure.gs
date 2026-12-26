// Pure-GS extraction: src/evolution.mjs:9446-9545 (memo insertion, overhead & eviction guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn memo_bypass_eval(budget: int, has_key: int, unbound: int) -> int =
  (budget == 0 || has_key == 0 || unbound != 0) ? 1 : 0;

fn entry_overhead(rep_len: int, obs_bytes: int) -> int =
  128 + 2 * rep_len + obs_bytes;

fn key_entry_bytes(key_len: int) -> int =
  128 + 2 * key_len;

fn memo_fits_budget(size: int, key_bytes: int, budget: int) -> int =
  (size + key_bytes) <= budget ? 1 : 0;

fn need_evict_entry(bytes: int, size: int, has_tuple: int, key_bytes: int, budget: int, entries_size: int) -> int =
  ((bytes + size + (has_tuple != 0 ? 0 : key_bytes)) > budget && entries_size > 0) ? 1 : 0;

fn should_capture_template(is_root_result: int, has_result_sources: int) -> int =
  (is_root_result == 0 && has_result_sources != 0) ? 1 : 0;

fn should_observe(has_trace: int, sources_size: int) -> int =
  (has_trace != 0 && sources_size > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? memo_bypass_eval(a, b, c) :
  op == 1 ? entry_overhead(a, b) :
  op == 2 ? key_entry_bytes(a) :
  op == 3 ? memo_fits_budget(a, b, c) :
  op == 4 ? need_evict_entry(a, b, c, d, e, f) :
  op == 5 ? should_capture_template(a, b) :
  op == 6 ? should_observe(a, b) :
  99;
