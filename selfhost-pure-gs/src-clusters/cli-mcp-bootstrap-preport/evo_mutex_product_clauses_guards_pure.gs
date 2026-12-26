// Pure-GS extraction: src/evolution.mjs:10346-10445 (mutuallyExclusiveGuards & productClauses guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn interval_ne_conflict(ip_ne: int, iq_lo: int, iq_hi: int) -> int =
  (iq_lo == ip_ne && iq_hi == ip_ne) ? 1 : 0;

fn interval_disjoint(has_ip_hi: int, ip_hi: int, has_iq_lo: int, iq_lo: int, has_iq_hi: int, iq_hi: int, ip_lo: int) -> int =
  ((has_ip_hi != 0 && has_iq_lo != 0 && ip_hi < iq_lo) || (has_iq_hi != 0 && iq_hi < ip_lo)) ? 1 : 0;

fn product_work_over_budget(work: int, budget: int) -> int =
  work > budget ? 1 : 0;

fn product_budget_calc(dep_size: int) -> int =
  32 * (dep_size + 1);

fn product_if_route(op_is_if: int, type_is_bool: int, dep_a: int, same_bc: int) -> int =
  (op_is_if == 0 || type_is_bool == 0 || dep_a != 0) ? 0 :
  (same_bc != 0 ? 1 : 2);

fn lift_if_match(op_is_if: int, args_len: int, dep_cond: int, dep_t: int, dep_f: int) -> int =
  (op_is_if != 0 && args_len == 3 && dep_cond == 0 && (dep_t != 0 || dep_f != 0)) ? 1 : 0;

fn or_dep_left_lift(op_is_or: int, dep_a: int, dep_b: int) -> int =
  (op_is_or != 0 && dep_a == 0 && dep_b != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? interval_ne_conflict(a, b, c) :
  op == 1 ? interval_disjoint(a, b, c, d, e, f, g) :
  op == 2 ? product_work_over_budget(a, b) :
  op == 3 ? product_budget_calc(a) :
  op == 4 ? product_if_route(a, b, c, d) :
  op == 5 ? lift_if_match(a, b, c, d, e) :
  op == 6 ? or_dep_left_lift(a, b, c) : 0;
