// Pure-GS zero-libc port of src/evolution.mjs algorithmGoalTransitions & closeBody guards (W98).
// Mirrors lines 4217-4316. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn goal_guard_admit(guard_is_lit:int, guard_true:int, type_eq:int, has_args:int) -> int =
  (guard_is_lit != 0 && guard_true != 0 && type_eq != 0 && has_args != 0) ? 1 : 0;

fn stable_dep_guard(has_prev:int, sem_hash_eq:int) -> int =
  (has_prev == 0 || sem_hash_eq == 0) ? 201 : 0;

fn close_body_tick_guard(work_count:int) -> int =
  work_count > 100000 ? 301 : 0;

fn close_call_guard(is_call_op:int, fn_total:int, has_fn:int) -> int =
  (is_call_op != 0 && fn_total != 0 && has_fn != 0) ? 1 : 0;

fn algo_alt_skip_guard(has_a:int, has_b:int, sig_eq:int, body_hash_eq:int) -> int =
  (has_a == 0 || has_b == 0 || sig_eq == 0 || body_hash_eq != 0) ? 1 : 0;

fn algo_recipe_admit_guard(closed_expanded:int, is_ring:int, rel_eq:int) -> int =
  (closed_expanded == 0 && is_ring != 0) ? 0 :
  ((closed_expanded == 0 && rel_eq == 0) ? 0 : 1);

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? goal_guard_admit(a0, a1, a2, a3) :
  (op == 2 ? stable_dep_guard(a0, a1) :
  (op == 3 ? close_body_tick_guard(a0) :
  (op == 4 ? close_call_guard(a0, a1, a2) :
  (op == 5 ? algo_alt_skip_guard(a0, a1, a2, a3) :
  (op == 6 ? algo_recipe_admit_guard(a0, a1, a2) : 999)))));
