// Pure-GS W294 guard module: mcp_native_machine_fallback_pressure_guards_pure
// Source: src/mcp-stdio.mjs:13486-13585 (guided fallback, replay/ram fallback, storage class, cost model, pressure/ready)

fn tag_id() -> int = 29402;

fn fallback_needed(has_guidance: int, measured_len: int, ordered_len: int) -> int =
  (has_guidance == 0 || measured_len != ordered_len + 1 || measured_len < 2) ? 1 : 0;

fn candidate_scan_stop(measured_len: int, attempts: int) -> int =
  (measured_len >= 6 || attempts >= 18) ? 1 : 0;

fn ram_search_needed(has_selected: int, storage_auto: int) -> int =
  (has_selected == 0 && storage_auto > 0) ? 1 : 0;

fn storage_class(stack_bytes: int) -> int =
  stack_bytes > 0 ? 1 : 2;

fn cost_model_id(target_id: int) -> int =
  target_id == 1 ? 1 :
  target_id == 2 ? 2 : 3;

fn cache_store_allowed(collect_cand: int, fragment_mode: int, has_proof_cache_dir: int) -> int =
  (collect_cand == 0 && fragment_mode == 0 && has_proof_cache_dir == 0) ? 1 : 0;

fn pressure_peak_next(peak: int, live: int, dead: int) -> int =
  (live + (dead > 0 ? 0 : 1)) > peak ? (live + (dead > 0 ? 0 : 1)) : peak;

fn ready_enqueue_now(is_var: int, dep_count: int) -> int =
  (is_var == 0 && dep_count == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? fallback_needed(a, b, c) :
  op == 3 ? candidate_scan_stop(a, b) :
  op == 4 ? ram_search_needed(a, b) :
  op == 5 ? storage_class(a) :
  op == 6 ? cost_model_id(a) :
  op == 7 ? cache_store_allowed(a, b, c) :
  op == 8 ? pressure_peak_next(a, b, c) :
  op == 9 ? ready_enqueue_now(a, b) :
  0;
