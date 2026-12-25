// Pure-GS zero-libc port of src/mcp-stdio.mjs batch tune/request boundary guards (W85).
// Mirrors lines 2504-2575. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: paired_idx(round_i, step_j) -> (round_i + step_j) % 2
//   mode=2: route_fit_ok(base_feasible, base_evict_zero, route_feasible, route_evict_zero) -> 1 fit, 0 defer
//   mode=3: break_even_batches(is_measured, research_ns, saving_ns) -> ceil(research_ns / saving_ns) or 0 if N/A
//   mode=4: request_op_ok(op_kind, has_cases, has_val_cases, has_fresh) -> 1 ok, 0 invalid (op_kind: 0=describe, 1=tune, 2=run, 3=other)
//   mode=5: placement_profile_ok(has_profile, extra_keys) -> 1 ok, 0 invalid
//   mode=6: record_local_ok(status_conflict) -> 1 remember, 0 skip

fn paired_idx(round_i:int, step_j:int) -> int =
  (round_i + step_j) % 2;

fn route_fit_ok(base_feasible:int, base_evict_zero:int, route_feasible:int, route_evict_zero:int) -> int =
  (base_feasible != 0 && base_evict_zero != 0 && route_feasible != 0 && route_evict_zero != 0) ? 1 : 0;

fn break_even_batches(is_measured:int, research_ns:int, saving_ns:int) -> int =
  (is_measured == 0 || research_ns <= 0 || saving_ns <= 0) ? 0 :
  (research_ns + saving_ns - 1) / saving_ns;

fn request_op_ok(op_kind:int, has_cases:int, has_val_cases:int, has_fresh:int) -> int =
  op_kind == 0 ? ((has_cases == 0 && has_val_cases == 0 && has_fresh == 0) ? 1 : 0) :
  (op_kind == 1 ? 1 :
  (op_kind == 2 ? ((has_val_cases == 0 && has_fresh == 0) ? 1 : 0) : 0));

fn placement_profile_ok(has_profile:int, extra_keys:int) -> int =
  (has_profile != 0 && extra_keys == 0) ? 1 : 0;

fn record_local_ok(status_conflict:int) -> int =
  status_conflict == 0 ? 1 : 0;

fn selftest() -> int =
  paired_idx(0, 0) != 0 ? 1 :
  (paired_idx(0, 1) != 1 ? 2 :
  (paired_idx(1, 1) != 0 ? 3 :
  (route_fit_ok(1, 1, 1, 1) != 1 ? 4 :
  (route_fit_ok(1, 0, 1, 1) != 0 ? 5 :
  (break_even_batches(1, 100, 30) != 4 ? 6 :
  (break_even_batches(1, 90, 30) != 3 ? 7 :
  (break_even_batches(0, 100, 30) != 0 ? 8 :
  (request_op_ok(0, 0, 0, 0) != 1 ? 9 :
  (request_op_ok(0, 1, 0, 0) != 0 ? 10 :
  (request_op_ok(1, 1, 1, 1) != 1 ? 11 :
  (request_op_ok(2, 1, 0, 0) != 1 ? 12 :
  (request_op_ok(2, 1, 1, 0) != 0 ? 13 :
  (placement_profile_ok(1, 0) != 1 ? 14 :
  (record_local_ok(1) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? paired_idx(a, b) :
  (mode == 2 ? route_fit_ok(a, b, c, d) :
  (mode == 3 ? break_even_batches(a, b, c) :
  (mode == 4 ? request_op_ok(a, b, c, d) :
  (mode == 5 ? placement_profile_ok(a, b) :
  (mode == 6 ? record_local_ok(a) : -99))))));
