// Pure-GS extraction: src/evolution.mjs:14346-14445 (hot-graph admission, lease eviction & pack guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn hot_plan_evict(samples_len: int, median_us: int, baseline_us: int) -> int =
  (samples_len == 8 && median_us * 100 >= baseline_us * 95) ? 1 : 0;

fn hot_cold_decision(uses: int, budget: int, ref_len: int, visited: int) -> int =
  uses + 1 < 25 ? 1 :
  budget == 0 ? 2 :
  ref_len + 1 < 8 ? 3 :
  visited >= 128 ? 4 : 5;

fn hot_root_eligible(has_id: int, call_free: int, has_nested: int) -> int =
  (has_id == 1 && call_free == 1 && has_nested == 1) ? 1 : 0;

fn hot_packed_dispatch(roots_len: int, has_completed: int, has_packed: int) -> int =
  (roots_len == 1 && has_completed == 0 && has_packed == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? hot_plan_evict(a, b, c) :
  op == 1 ? hot_cold_decision(a, b, c, d) :
  op == 2 ? a * 4 :
  op == 3 ? hot_root_eligible(a, b, c) :
  op == 4 ? hot_packed_dispatch(a, b, c) : 9;
