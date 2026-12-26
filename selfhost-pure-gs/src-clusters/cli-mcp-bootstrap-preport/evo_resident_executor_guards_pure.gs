// evo_resident_executor_guards_pure.gs — src/evolution.mjs:16346-16445
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: compact_slack(expanded_words, shape_words, slack, observed) -> slack if expanded <= 2*shape else observed
// mode 2: grow_capacity(current, has_prev, prev) -> current if !has_prev || current <= prev else max(current, ceil(prev*3/2))
// mode 3: executor_init_ok(is_wasm, cache_entries) -> 1=ok, 0=fail
// mode 4: region_grow_pages(bytes, mem_bytes) -> pages_to_grow (65536 B/page)
// mode 5: reclaim_action(used_pages, alloc_pages, small_runs) -> 0=reset, 1=inc, 2=trim
// mode 6: prepare_input_only_ok(input_only, has_input_bytes) -> 1=ok, 0=fail
fn evo_compact_slack(expanded: int, shape: int, slack: int, observed: int) -> int =
  expanded <= 2 * shape ? slack : observed;

fn evo_grow_cap(current: int, has_prev: int, prev: int) -> int =
  (has_prev == 0 || current <= prev) ? current
  : (current > (prev * 3 + 1) / 2 ? current : (prev * 3 + 1) / 2);

fn evo_exec_init_ok(is_wasm: int, cache_entries: int) -> int =
  is_wasm != 0 && cache_entries >= 1 ? 1 : 0;

fn evo_grow_pages(bytes: int, mem_bytes: int) -> int =
  (bytes + 65535) / 65536 > mem_bytes / 65536
    ? (bytes + 65535) / 65536 - mem_bytes / 65536
    : 0;

fn evo_reclaim_action(used_pages: int, alloc_pages: int, small_runs: int) -> int =
  alloc_pages < 4 * (used_pages > 1 ? used_pages : 1) ? 0
  : (small_runs + 1 < 8 ? 1 : 2);

fn evo_prep_input_ok(input_only: int, has_in: int) -> int =
  input_only == 0 || has_in != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_compact_slack(a, b, c, d)
  : mode == 2 ? evo_grow_cap(a, b, c)
  : mode == 3 ? evo_exec_init_ok(a, b)
  : mode == 4 ? evo_grow_pages(a, b)
  : mode == 5 ? evo_reclaim_action(a, b, c)
  : mode == 6 ? evo_prep_input_ok(a, b)
  : 0;
