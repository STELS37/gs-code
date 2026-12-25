// Pure-GS zero-libc port of src/evolution.mjs parametric transition & polynomial work-cap guards (W54).
// Mirrors verifyParametricTransition (lines 2025-2060).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: roots_ok(pattern_roots, template_roots) -> 1 ok, 0 reject
//   mode=2: slot_usage_ok(slot_count, used_count, declared_params, unknown_used) -> 1 ok, 0 reject
//   mode=3: poly_work_tick(current_work, delta) -> new work total (<=100000) or -1 exhausted
//   mode=4: is_valid_param_cap(declared_params, max_slots) -> 1 ok, 0 reject
//   mode=5: transition_admit(roots_flag, slots_flag, work_total) -> 1 admit, 0 reject

fn roots_ok(pattern_roots:int, template_roots:int) -> int =
  (pattern_roots == 1 && template_roots == 1) ? 1 : 0;

fn slot_usage_ok(slot_count:int, used_count:int, declared_params:int, unknown_used:int) -> int =
  (slot_count < 0 || used_count < 0 || declared_params < 0 || unknown_used < 0) ? 0 :
  ((slot_count > 0 && used_count == 0) ? 0 :
  ((unknown_used == 0 && slot_count == declared_params) ? 1 : 0));

fn poly_work_tick(current_work:int, delta:int) -> int =
  (current_work < 0 || delta < 0 || current_work > 100000 || delta > 100000 - current_work) ? -1 :
  (current_work + delta);

fn is_valid_param_cap(declared_params:int, max_slots:int) -> int =
  (declared_params >= 0 && max_slots >= 0 && declared_params <= max_slots) ? 1 : 0;

fn transition_admit(roots_flag:int, slots_flag:int, work_total:int) -> int =
  (roots_flag != 0 && slots_flag != 0 && work_total >= 0 && work_total <= 100000) ? 1 : 0;

fn selftest() -> int =
  roots_ok(1, 1) != 1 ? 1 :
  (roots_ok(2, 1) != 0 ? 2 :
  (slot_usage_ok(2, 2, 2, 0) != 1 ? 3 :
  (slot_usage_ok(2, 0, 2, 0) != 0 ? 4 :
  (slot_usage_ok(2, 1, 2, 1) != 0 ? 5 :
  (slot_usage_ok(2, 1, 3, 0) != 0 ? 6 :
  (slot_usage_ok(0, 0, 0, 0) != 1 ? 7 :
  (poly_work_tick(99990, 10) != 100000 ? 8 :
  (poly_work_tick(99990, 11) != -1 ? 9 :
  (is_valid_param_cap(3, 4) != 1 ? 10 :
  (transition_admit(1, 1, 100000) != 1 ? 11 :
  (transition_admit(1, 1, 100001) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? roots_ok(a, b) :
  (mode == 2 ? slot_usage_ok(a, b, c, d) :
  (mode == 3 ? poly_work_tick(a, b) :
  (mode == 4 ? is_valid_param_cap(a, b) :
  (mode == 5 ? transition_admit(a, b, c) : -99)))));
