// Pure-GS extraction: src/mcp-stdio.mjs:7686-7785 (KV working set / endpoint budget / join rows guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn lb_page_round(n: int) -> int =
  n == 0 ? 0 : (((n - 1) / 65536) + 1) * 65536;

fn kv_pages_ceil(len: int, page_tokens: int) -> int =
  (page_tokens == 0 || len == 0) ? 0 : (((len - 1) / page_tokens) + 1);

fn kv_added_pages(before: int, after: int, ctx_len: int, page_tokens: int) -> int =
  (page_tokens == 0 || after < before) ? 0 :
  (after - before) + (ctx_len % page_tokens != 0 ? 1 : 0);

fn endpoint_fits(peak_bytes: int, mem_budget: int) -> int =
  peak_bytes <= mem_budget ? 1 : 0;

fn endpoint_cache_budget(max_bytes: int, mem_budget: int, fixed_peak: int) -> int =
  fixed_peak >= mem_budget ? 0 :
  ((mem_budget - fixed_peak) < max_bytes ? (mem_budget - fixed_peak) : max_bytes);

fn endpoint_reclaim_target(estimated: int, cache_budget: int) -> int =
  estimated > cache_budget ? (estimated - cache_budget) : 0;

fn join_rows_zero_copy(parts_len: int, all_f32_adj: int) -> int =
  parts_len == 1 ? 1 : (all_f32_adj != 0 ? 2 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? lb_page_round(a) :
  op == 1 ? kv_pages_ceil(a, b) :
  op == 2 ? kv_added_pages(a, b, c, d) :
  op == 3 ? endpoint_fits(a, b) :
  op == 4 ? endpoint_cache_budget(a, b, c) :
  op == 5 ? endpoint_reclaim_target(a, b) :
  op == 6 ? join_rows_zero_copy(a, b) : 0;
