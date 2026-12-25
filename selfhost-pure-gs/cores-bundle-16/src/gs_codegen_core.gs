fn safe_max() -> int = 9007199254740991;

fn check_memo_decision(sub: int, x: int, y: int, z: int, opt: int, ip: int, work: int, rep: int) -> int =
  (sub == 0) ? ((x < 2) ? 0 : ((y != 0) ? 0 : ((z != 0) ? 0 : ((opt == 0) ? 1 : ((ip == 0) ? 1 : ((work > 100000) ? 1 : ((rep != 0) ? 1 : 0))))))) :
  (sub == 1) ? (((x + ((y != 0) ? 2 : 1)) > 2) ? 2 : (x + ((y != 0) ? 2 : 1))) :
  (sub == 2) ? ((x > 100000) ? 1 : 0) : (0 - 1);

fn check_context_and_arity(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x != 0) ? 1 : ((y != 0) ? 1 : 0)) :
  (sub == 1) ? ((x != 0) ? 0 : ((y == 0) ? 1 : ((y == 1) ? 2 : ((z != 0) ? 3 : 4)))) :
  (sub == 2) ? (x + ((y != 0) ? 1 : 0) + ((z != 0) ? 1 : 0)) : (0 - 1);

fn is_ints_eq(op_c: int, type_c: int) -> int =
  (((op_c == 1) ? 1 : ((op_c == 2) ? 1 : 0)) == 1) ? ((type_c >= 1) ? ((type_c <= 4) ? 1 : 0) : 0) : 0;

fn check_eq_and_primitive(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? is_ints_eq(x, y) :
  (sub == 1) ? ((is_ints_eq(x, y) == 1) ? ((y == 3) ? 1 : ((y == 4) ? 1 : ((z != 0) ? 1 : 0))) : 0) :
  (sub == 2) ? ((x != 0) ? 1 : ((y != 0) ? 1 : ((z != 0) ? 1 : 0))) : (0 - 1);

fn check_lowering_pass_flags(sub: int, x: int, y: int, z: int, w: int) -> int =
  (sub == 0) ? ((x != 0) ? ((y == 0) ? 1 : 0) : 0) :
  (sub == 1) ? ((x == 0) ? ((y != 0) ? ((z != 0) ? ((w != 0) ? 1 : 0) : 0) : 0) : 0) :
  (sub == 2) ? ((x != 0) ? ((y != 0) ? 1 : 0) : 0) :
  (sub == 3) ? ((x != 0) ? ((y != 0) ? 1 : 0) : 0) :
  (sub == 4) ? ((x != 0) ? ((y != 0) ? 1 : 0) : 0) :
  (sub == 5) ? ((x != 0) ? 1 : 0) : (0 - 1);

fn check_summary_sum_clamp(sub: int, a: int, b: int) -> int =
  (sub == 0) ? ((a + b > safe_max()) ? safe_max() : (a + b)) :
  (sub == 1) ? ((a + b > safe_max()) ? 1 : 0) : (0 - 1);

fn check_shared_calls_delta(is_cs: int, before_c: int, after_c: int) -> int =
  (is_cs != 0) ? (before_c - after_c) : 0;

fn classify_collection_method(sub: int, m: int) -> int =
  (sub == 0) ? ((m >= 1) ? ((m <= 3) ? 1 : 0) : 0) :
  (sub == 1) ? ((m == 3) ? 1 : 0) :
  (sub == 2) ? ((m == 2) ? 1 : 0) :
  (sub == 3) ? ((m == 4) ? 1 : 0) :
  (sub == 4) ? ((m == 5) ? 1 : 0) : (0 - 1);

fn check_demand_runtime_needs(sub: int, d: int, has_ev: int) -> int =
  (sub == 0) ? ((d == 1) ? 1 : ((d == 2) ? 1 : 0)) :
  (sub == 1) ? ((d == 3) ? 1 : 0) :
  (sub == 2) ? ((d == 4) ? 1 : 0) :
  (sub == 3) ? ((d == 5) ? 1 : 0) :
  (sub == 4) ? ((d == 5) ? ((has_ev != 0) ? 1 : 0) : 0) :
  (sub == 5) ? ((d == 4) ? 1 : ((d == 5) ? 1 : 0)) : (0 - 1);

fn check_wrapper_needed(ctx: int, adm: int, host_l: int) -> int =
  (ctx != 0) ? 1 : ((adm != 0) ? 1 : ((host_l != 0) ? 1 : 0));

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  (a0 == 0) ? check_memo_decision(a1, a2, a3, a4, a5, a6, a7, a8) :
  (a0 == 1) ? check_context_and_arity(a1, a2, a3, a4) :
  (a0 == 2) ? check_eq_and_primitive(a1, a2, a3, a4) :
  (a0 == 3) ? check_lowering_pass_flags(a1, a2, a3, a4, a5) :
  (a0 == 4) ? check_summary_sum_clamp(a1, a2, a3) :
  (a0 == 5) ? check_shared_calls_delta(a2, a3, a4) :
  (a0 == 6) ? classify_collection_method(a1, a2) :
  (a0 == 7) ? check_demand_runtime_needs(a1, a2, a3) :
  (a0 == 8) ? check_wrapper_needed(a2, a3, a4) : (0 - 1);
