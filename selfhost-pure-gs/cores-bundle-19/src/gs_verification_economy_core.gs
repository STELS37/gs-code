// Pure-GS extraction of decision/validation/bounds/cost logic from
// /srv/projects/gs-code/src/native-verification-economy.mjs (lines 1-413).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn max_i(a: int, b: int) -> int = a > b ? a : b;

fn get_const(sub: int) -> int =
  sub == 0 ? 128 :
  sub == 1 ? 16384 :
  sub == 2 ? 16384 :
  sub == 3 ? 512 :
  sub == 4 ? 64 : -1;

fn inspect_bounds(sub: int, depth: int, height: int, nodes: int, bits: int, cost: int) -> int =
  sub == 0 ? ((depth >= 0 && depth <= 64 && height >= 0 && depth + height <= 64 && nodes >= 0 && nodes <= 512 && bits >= 0 && bits <= 16384 && cost >= 0 && cost <= 16384) ? 1 : 0) :
  sub == 1 ? ((depth >= 0 && height >= 0 && depth + height <= 64) ? 1 : 0) :
  sub == 2 ? ((nodes >= 0 && nodes <= 512 && bits >= 0 && bits <= 16384 && cost >= 0 && cost <= 16384) ? 1 : 0) : -1;

fn int_bits_raw(op_code: int, b0: int, b1: int) -> int =
  op_code == 0 ? b0 + b1 :
  op_code == 1 ? max_i(b0, b1) + 1 :
  op_code == 2 ? max_i(b0, b1) : -1;

fn int_bits(sub: int, op_code: int, b0: int, b1: int) -> int =
  sub == 0 ? int_bits_raw(op_code, b0, b1) :
  sub == 1 ? ((int_bits_raw(op_code, b0, b1) >= 0 && int_bits_raw(op_code, b0, b1) <= 16384) ? 1 : 0) : -1;

fn interval_check(sub: int, has_lo: int, lo: int, has_hi: int, hi: int, prev_has_hi: int, prev_hi: int) -> int =
  sub == 0 ? ((has_lo == 0 || has_hi == 0 || lo <= hi) ? 1 : 0) :
  sub == 1 ? ((prev_has_hi == 0 || has_lo == 0 || lo <= prev_hi + 1) ? 1 : 0) :
  sub == 2 ? ((has_lo == 1 && has_hi == 1 && lo <= hi) ? (hi - lo + 1) : -1) : -1;

fn interval_intersect_nonempty(sub: int, hla: int, la: int, hha: int, ha: int, hlb: int, lb: int, hhb: int, hb: int) -> int =
  sub == 0 ? (
    ((hla == 0 && hlb == 0) || (hha == 0 && hhb == 0)) ? 1 :
    ((hla == 0 ? lb : (hlb == 0 ? la : (la > lb ? la : lb))) <= (hha == 0 ? hb : (hhb == 0 ? ha : (ha < hb ? ha : hb))) ? 1 : 0)
  ) : -1;

fn should_widen_projection(sub: int, count: int) -> int =
  sub == 0 ? (count > 128 ? 1 : 0) : -1;

fn alias_budget_ok(sub: int, nodes: int) -> int =
  sub == 0 ? ((nodes >= 0 && nodes <= 1024) ? 1 : 0) : -1;

fn decide_gate(sub: int, param_len: int, indep_len: int, all_indep_scalar: int, irrel_type_len_ok: int, has_opaque_non_var: int) -> int =
  sub == 0 ? ((param_len >= 0 && param_len <= 128 && indep_len >= 0 && indep_len <= 32 && all_indep_scalar == 1 && irrel_type_len_ok == 1 && has_opaque_non_var == 0) ? 1 : 0) :
  sub == 1 ? ((param_len >= 0 && param_len <= 128) ? 1 : 0) :
  sub == 2 ? ((indep_len >= 0 && indep_len <= 32 && all_indep_scalar == 1) ? 1 : 0) : -1;

fn eff_cost(plan_cost: int, opaque_len: int, extra_work: int) -> int =
  plan_cost + opaque_len * 4 + extra_work;

fn effective_cost_and_exhaustive(sub: int, plan_cost: int, opaque_len: int, extra_work: int, finite: int, cardinality: int, lim: int) -> int =
  sub == 0 ? eff_cost(plan_cost, opaque_len, extra_work) :
  sub == 1 ? ((finite == 1 && lim >= 1 && cardinality >= 0 && cardinality <= lim) ? 1 : 0) :
  sub == 2 ? ((finite == 1 && cardinality == 0) ? 1 : 0) : -1;

fn limit_at_least_one(sub: int, plan_cost: int, opaque_len: int, extra_work: int) -> int =
  sub == 0 ? ((eff_cost(plan_cost, opaque_len, extra_work) >= 1 && eff_cost(plan_cost, opaque_len, extra_work) <= 16384) ? 1 : 0) : -1;

fn mul_extra_cost_tier(sub: int, b0: int, b1: int) -> int =
  sub == 0 ? (b0 * b1 <= 0 ? 0 : (b0 * b1 <= 65536 ? 1 : (b0 * b1 <= 131072 ? 2 : 3))) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? get_const(a1) :
  a0 == 1 ? inspect_bounds(a1, a2, a3, a4, a5, a6) :
  a0 == 2 ? int_bits(a1, a2, a3, a4) :
  a0 == 3 ? interval_check(a1, a2, a3, a4, a5, a6, a7) :
  a0 == 4 ? interval_intersect_nonempty(a1, a2, a3, a4, a5, a6, a7, a8, a9) :
  a0 == 5 ? should_widen_projection(a1, a2) :
  a0 == 6 ? alias_budget_ok(a1, a2) :
  a0 == 7 ? decide_gate(a1, a2, a3, a4, a5, a6) :
  a0 == 8 ? effective_cost_and_exhaustive(a1, a2, a3, a4, a5, a6, a7) :
  a0 == 9 ? limit_at_least_one(a1, a2, a3, a4) :
  a0 == 10 ? mul_extra_cost_tier(a1, a2, a3) :
  -999;
