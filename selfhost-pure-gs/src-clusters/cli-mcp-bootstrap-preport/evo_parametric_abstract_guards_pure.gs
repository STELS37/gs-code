// Pure-GS zero-libc port of src/evolution.mjs parametric transition abstraction guards (W67).
// Mirrors lines 2055 and 2069-2092.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: can_abstract_relation(is_ring, slot_count, include_fixed) -> 1 emit, 0 skip
//   mode=2: should_emit_fixed(include_fixed, slot_count) -> 1 emit fixed alt, 0 no
//   mode=3: alternatives_count(is_ring, slot_count, include_fixed) -> 0 skip, 1 single, 2 both
//   mode=4: is_int_literal_node(is_lit, is_int) -> 1 if both nonzero, 0 else
//   mode=5: slot_bind_action(is_int_lit, already_seen) -> 0 skip, 1 bind new, 2 reuse
//   mode=6: work_tick_ok(cur_work, delta, limit) -> 1 within limit, 0 exhausted/invalid

fn can_abstract_relation(is_ring:int, slot_count:int, include_fixed:int) -> int =
  (is_ring != 0 && (slot_count > 0 || include_fixed != 0)) ? 1 : 0;

fn should_emit_fixed(include_fixed:int, slot_count:int) -> int =
  (include_fixed != 0 && slot_count > 0) ? 1 : 0;

fn alternatives_count(is_ring:int, slot_count:int, include_fixed:int) -> int =
  can_abstract_relation(is_ring, slot_count, include_fixed) == 0 ? 0 :
  (should_emit_fixed(include_fixed, slot_count) != 0 ? 2 : 1);

fn is_int_literal_node(is_lit:int, is_int:int) -> int =
  (is_lit != 0 && is_int != 0) ? 1 : 0;

fn slot_bind_action(is_int_lit:int, already_seen:int) -> int =
  is_int_lit == 0 ? 0 : (already_seen == 0 ? 1 : 2);

fn work_tick_ok(cur_work:int, delta:int, limit:int) -> int =
  (cur_work >= 0 && delta >= 0 && limit >= 0 && (cur_work + delta) <= limit) ? 1 : 0;

fn selftest() -> int =
  can_abstract_relation(0, 2, 1) != 0 ? 1 :
  (can_abstract_relation(1, 0, 0) != 0 ? 2 :
  (can_abstract_relation(1, 0, 1) != 1 ? 3 :
  (can_abstract_relation(1, 2, 0) != 1 ? 4 :
  (should_emit_fixed(1, 2) != 1 ? 5 :
  (should_emit_fixed(1, 0) != 0 ? 6 :
  (alternatives_count(1, 2, 1) != 2 ? 7 :
  (alternatives_count(1, 2, 0) != 1 ? 8 :
  (is_int_literal_node(1, 1) != 1 ? 9 :
  (slot_bind_action(1, 0) != 1 ? 10 :
  (slot_bind_action(1, 1) != 2 ? 11 :
  (work_tick_ok(99990, 10, 100000) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? can_abstract_relation(a, b, c) :
  (mode == 2 ? should_emit_fixed(a, b) :
  (mode == 3 ? alternatives_count(a, b, c) :
  (mode == 4 ? is_int_literal_node(a, b) :
  (mode == 5 ? slot_bind_action(a, b) :
  (mode == 6 ? work_tick_ok(a, b, c) : -99))))));
