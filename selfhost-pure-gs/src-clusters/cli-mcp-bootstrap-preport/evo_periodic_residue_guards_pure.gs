fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn cover_build_action(has_uncond: int, index: int, ordered_len: int) -> int =
  (is_bool(has_uncond) == 0 || index < 0 || ordered_len < 0) ? 0 :
  (has_uncond == 1) ? 1 :
  (index == ordered_len) ? 0 : 2;

fn project_residues_mode(period: int, has_fixed: int) -> int =
  (period <= 0 || is_bool(has_fixed) == 0) ? 0 :
  (period == 1) ? 1 :
  (has_fixed == 1) ? 2 : 3;

fn periodic_plan_admitted(has_period: int, degree: int, clock_dep: int, period: int, transient: int) -> int =
  (is_bool(has_period) == 0 || is_bool(clock_dep) == 0 || degree < 0 || period < 0 || transient < 0) ? 0 :
  (has_period == 1 && degree == 0 && clock_dep == 0 && period >= 1) ? 1 : 0;

fn periodic_at_size_ok(n: int, depth: int, exp_bytes: int, work: int, nodes: int) -> int =
  (n < 0 || depth < 0 || exp_bytes < 0 || work < 0 || nodes < 0) ? 0 :
  (n <= 4096 && depth <= 96 && exp_bytes <= 131072 && (work + nodes) <= 4096) ? 1 : 0;

fn periodic_result_wrap(nonneg: int, transient: int) -> int =
  (is_bool(nonneg) == 0 || transient < 0) ? 0 :
  (nonneg == 1 || transient > 0) ? 1 : 2;

fn control_cover_init_ok(has_init: int, init_len: int, width: int, args_ok: int) -> int =
  (is_bool(has_init) == 0 || init_len < 0 || width < 0 || is_bool(args_ok) == 0) ? 0 :
  (has_init == 1 && init_len == width && width > 0 && args_ok == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26101) ? (
    (op == 0) ? cover_build_action(a1, a2, a3) :
    (op == 1) ? project_residues_mode(a1, a2) :
    (op == 2) ? periodic_plan_admitted(a1, a2, a3, a4, a5) :
    (op == 3) ? periodic_at_size_ok(a1, a2, a3, a4, a5) :
    (op == 4) ? periodic_result_wrap(a1, a2) :
    (op == 5) ? control_cover_init_ok(a1, a2, a3, a4) : 0
  ) : 0;
