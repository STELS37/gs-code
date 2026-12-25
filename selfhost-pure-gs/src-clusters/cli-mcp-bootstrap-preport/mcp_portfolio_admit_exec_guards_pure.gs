// Pure-GS zero-libc port of src/mcp-stdio.mjs batch portfolio admit/quote/execute guards (W82).
// Mirrors lines 2290-2360.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: workspace_extent(arena_bytes, retention_bytes, output_bytes, length) -> total bytes (-1 if invalid)
//   mode=2: partial_reuse_ok(unique_reqs, has_dup_in_unique) -> 1 ok, 0 no
//   mode=3: route_eligible_ok(has_memo, partial_reuse) -> 1 eligible, 0 skip
//   mode=4: quote_action(extent, capacity) -> 0 quote_native, 1 workspace_capacity_exceeded
//   mode=5: exec_lease_action(extent, capacity, lease_reserved) -> 0 proceed, 1 deferred_capacity, 2 return_lease
//   mode=6: exec_backend_action(is_prepared, optional, backend_eq_plan, placement_hash_eq) -> 0 ok, 1 deferred_fallback, 2 fail_placement
//   mode=7: reuse_prior_ok(is_reference, source_idx, current_idx) -> 1 reuse_quotient, 0 execute

fn workspace_extent(arena_bytes:int, retention_bytes:int, output_bytes:int, length:int) -> int =
  (arena_bytes < 0 || retention_bytes < 0 || output_bytes < 0 || length < 0) ? -1 :
  arena_bytes + retention_bytes + output_bytes * length;

fn partial_reuse_ok(unique_reqs:int, has_dup_in_unique:int) -> int =
  (unique_reqs > 1 && has_dup_in_unique != 0) ? 1 : 0;

fn route_eligible_ok(has_memo:int, partial_reuse:int) -> int =
  (has_memo == 0 || partial_reuse != 0) ? 1 : 0;

fn quote_action(extent:int, capacity:int) -> int =
  extent > capacity ? 1 : 0;

fn exec_lease_action(extent:int, capacity:int, lease_reserved:int) -> int =
  extent > capacity ? 1 : (lease_reserved != 0 ? 0 : 2);

fn exec_backend_action(is_prepared:int, optional:int, backend_eq_plan:int, placement_hash_eq:int) -> int =
  is_prepared != 0 ? ((optional != 0 && backend_eq_plan == 0) ? 1 : 0) :
  (placement_hash_eq == 0 ? 2 : 0);

fn reuse_prior_ok(is_reference:int, source_idx:int, current_idx:int) -> int =
  (is_reference == 0 && source_idx != current_idx) ? 1 : 0;

fn selftest() -> int =
  workspace_extent(100, 200, 16, 4) != 364 ? 1 :
  (workspace_extent(100, -1, 16, 4) != -1 ? 2 :
  (partial_reuse_ok(1, 1) != 0 ? 3 :
  (partial_reuse_ok(2, 1) != 1 ? 4 :
  (partial_reuse_ok(3, 0) != 0 ? 5 :
  (route_eligible_ok(0, 0) != 1 ? 6 :
  (route_eligible_ok(1, 0) != 0 ? 7 :
  (route_eligible_ok(1, 1) != 1 ? 8 :
  (quote_action(500, 400) != 1 ? 9 :
  (quote_action(400, 400) != 0 ? 10 :
  (exec_lease_action(500, 400, 1) != 1 ? 11 :
  (exec_lease_action(300, 400, 0) != 2 ? 12 :
  (exec_backend_action(1, 1, 0, 1) != 1 ? 13 :
  (exec_backend_action(0, 0, 1, 0) != 2 ? 14 :
  (reuse_prior_ok(0, 0, 2) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? workspace_extent(a, b, c, d) :
  (mode == 2 ? partial_reuse_ok(a, b) :
  (mode == 3 ? route_eligible_ok(a, b) :
  (mode == 4 ? quote_action(a, b) :
  (mode == 5 ? exec_lease_action(a, b, c) :
  (mode == 6 ? exec_backend_action(a, b, c, d) :
  (mode == 7 ? reuse_prior_ok(a, b, c) : -99)))))));
