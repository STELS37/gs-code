// Pure-GS native-language-budget KV, residency, placement & working-set core
// Extracted from gs-code/src/native-language-budget.mjs (7,532 B, 93 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn nlb_max2(a: int, b: int) -> int =
  (a >= b) ? a : b;

fn nlb_min2(a: int, b: int) -> int =
  (a <= b) ? a : b;

fn nlb_kv_page_bytes(kv_heads: int, head_width: int, page_tokens: int, layer_count: int) -> int =
  8 * kv_heads * head_width * page_tokens * layer_count;

fn nlb_kv_added_pages(before: int, after: int, has_tail: int) -> int =
  (after - before) + ((has_tail == 1) ? 1 : 0);

fn nlb_kv_tail_copy(has_tail: int, page_bytes: int) -> int =
  (has_tail == 1) ? page_bytes : 0;

fn nlb_primary_working_bytes(host_dense: int, packed: int, region_res: int, is_replicated: int, rep_res: int) -> int =
  host_dense + packed + region_res + ((is_replicated == 1) ? rep_res : 0);

fn nlb_endpoint_peak(cur_primary: int, existing_kv: int, payload: int, memo: int, pinned: int) -> int =
  cur_primary + existing_kv + payload + memo + pinned;

fn nlb_cache_budget(max_bytes: int, mem_budget: int, fixed_peak: int) -> int =
  nlb_min2(max_bytes, nlb_max2(0, mem_budget - fixed_peak));

fn nlb_endpoint_fits(peak: int, mem_budget: int) -> int =
  (peak <= mem_budget) ? 1 : 0;

fn nlb_reclaim_target(estimated: int, cache_budget: int) -> int =
  nlb_max2(0, estimated - cache_budget);

fn nlb_region_reserved(region_req: int, existing_res: int) -> int =
  nlb_max2(region_req, existing_res);

fn nlb_region_fits_wasm32(region_req: int) -> int =
  (region_req <= 4294967296) ? 1 : 0;

fn nlb_cold_placement_peak(decision: int, cur_primary: int, placed_res: int) -> int =
  (decision == 0) ? (cur_primary + placed_res) :
    ((decision == 1) ? (cur_primary + placed_res) :
      ((decision == 2) ? cur_primary : (0 - 1)));

fn nlb_param_and_region_bytes(decision: int, cur_primary: int, host_dense: int, placed_res: int, region_res: int, growth: int) -> int =
  (decision == 0) ? ((cur_primary - host_dense) + region_res) :
    ((decision == 1) ? (cur_primary + region_res) :
      ((decision == 2) ? (cur_primary + growth) : (0 - 1)));

fn nlb_existing_kv_ok(existing_kv: int, cur_reserved: int) -> int =
  (existing_kv >= cur_reserved) ? 1 : 0;

fn nlb_transient_bytes(tokens: int, head_width: int, hidden_size: int, emb_out: int, max_layer_or_head: int) -> int =
  (tokens * head_width * 4) + (tokens * 8) + emb_out + (tokens * hidden_size * 4) + max_layer_or_head + (tokens * 4);

fn nlb_execution_peak(param_reg: int, sep_arena: int, peak_kv: int, transient: int, memo: int) -> int =
  param_reg + sep_arena + peak_kv + transient + memo;

fn nlb_total_peak(exec_peak: int, place_peak: int, pinned: int) -> int =
  nlb_max2(exec_peak, place_peak) + pinned;

fn nlb_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? nlb_kv_page_bytes(a, b, c, d) :
    ((op == 1) ? nlb_kv_added_pages(a, b, c) :
      ((op == 2) ? nlb_kv_tail_copy(a, b) :
        ((op == 3) ? nlb_primary_working_bytes(a, b, c, d, e) :
          ((op == 4) ? nlb_endpoint_peak(a, b, c, d, e) :
            ((op == 5) ? nlb_cache_budget(a, b, c) :
              ((op == 6) ? nlb_endpoint_fits(a, b) :
                nlb_reclaim_target(a, b)))))));

fn nlb_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 8) ? nlb_region_reserved(a, b) :
    ((op == 9) ? nlb_region_fits_wasm32(a) :
      ((op == 10) ? nlb_cold_placement_peak(a, b, c) :
        ((op == 11) ? nlb_param_and_region_bytes(a, b, c, d, e, f) :
          ((op == 12) ? nlb_existing_kv_ok(a, b) :
            ((op == 13) ? nlb_transient_bytes(a, b, c, d, e) :
              ((op == 14) ? nlb_execution_peak(a, b, c, d, e) :
                ((op == 15) ? nlb_total_peak(a, b, c) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? nlb_dispatch_lo(op, a, b, c, d, e) : nlb_dispatch_hi(op, a, b, c, d, e, f);
