fn evo_tag() -> int = 29701;

fn build_node_admitted(is_group: int, extrema_len: int, exprs_supported: int) -> int =
  (is_group != 0 && extrema_len == 0 && exprs_supported != 0) ? 1 : 0;

fn build_header_size(sums_len: int) -> int =
  1 + sums_len;

fn build_base_offset(sums_len: int, constants_len: int) -> int =
  1 + sums_len + constants_len;

fn build_arena_length(sums_len: int, constants_len: int, fields_len: int) -> int =
  1 + sums_len + constants_len + (128 * fields_len);

fn build_kernel_cache_evict(kernels_size: int) -> int =
  kernels_size > 512 ? 1 : 0;

fn reduce_can_run(has_scan_packed: int, has_plan: int) -> int =
  (has_scan_packed != 0 && has_plan != 0) ? 1 : 0;

fn reduce_receipt_ok(run_rc: int) -> int =
  run_rc == 1 ? 1 : 0;

fn reduce_use_fast_path(admitted: int, run_rc: int, is_wasm_rt_err: int) -> int =
  admitted == 0 ? 0 :
  run_rc == 1 ? 1 :
  is_wasm_rt_err != 0 ? 2 :
  9;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? build_node_admitted(a, b, c) :
  op == 2 ? build_header_size(a) :
  op == 3 ? build_base_offset(a, b) :
  op == 4 ? build_arena_length(a, b, c) :
  op == 5 ? build_kernel_cache_evict(a) :
  op == 6 ? reduce_can_run(a, b) :
  op == 7 ? reduce_receipt_ok(a) :
  op == 8 ? reduce_use_fast_path(a, b, c) :
  999;
