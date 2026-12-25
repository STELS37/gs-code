// Pure-GS path-sensitive conditional specialization budget, cost & rule core
// Extracted from gs-code/src/native-condition-opt.mjs (15,942 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: co_is_numeric_type(t)
//   1: co_arith_weight(op_id)
//   2: co_is_comparison(op_id)
//   3: co_is_ring_op(op_id)
//   4: co_budget_ok(kind, value)
//   5: co_norm_eligible(is_cmp, is_total, arith_cost)
//   6: co_norm_accept(after_cost, before_cost, same_formula)
//   7: co_short_circuit(op_is_and, known_val)
//   8: co_if_branch(known_val)
//   9: co_assume_recurse(op_id, positive)
//  10: co_has_changed(body_diff, req_len_a, req_len_b, any_req_diff)
//  11: co_call_precond_eligible(exhausted, req_len, all_rt, all_pn, all_at)

fn co_is_numeric_type(t: int) -> int =
  (t == 1 || t == 2) ? 1 : 0;

fn co_arith_weight(op_id: int) -> int =
  (op_id == 1 || op_id == 2 || op_id == 3) ? 1 :
  ((op_id == 4) ? 3 : 0);

fn co_is_comparison(op_id: int) -> int =
  (op_id >= 1 && op_id <= 6) ? 1 : 0;

fn co_is_ring_op(op_id: int) -> int =
  (op_id >= 1 && op_id <= 14) ? 1 : 0;

fn co_budget_ok(kind: int, value: int) -> int =
  (kind == 0) ? ((value <= 30000) ? 1 : 0) :
  ((kind == 1) ? ((value < 64) ? 1 : 0) :
  ((kind == 2) ? ((value <= 60000) ? 1 : 0) :
  ((kind == 3) ? ((value <= 512) ? 1 : 0) :
  ((kind == 4) ? ((value <= 64) ? 1 : 0) :
  ((kind == 5) ? ((value <= 20000) ? 1 : 0) : 0)))));

fn co_norm_eligible(is_cmp: int, is_total: int, arith_cost: int) -> int =
  (is_cmp == 1 && is_total == 1 && arith_cost >= 3) ? 1 : 0;

fn co_norm_accept(after_cost: int, before_cost: int, same_formula: int) -> int =
  (after_cost < before_cost && same_formula == 1) ? 1 : 0;

fn co_short_circuit(op_is_and: int, known_val: int) -> int =
  ((op_is_and == 1 && known_val == 1) || (op_is_and == 0 && known_val == 0)) ? 1 : 0;

fn co_if_branch(known_val: int) -> int =
  (known_val == 1) ? 1 : 2;

fn co_assume_recurse(op_id: int, positive: int) -> int =
  ((op_id == 1 && positive == 1) || (op_id == 2 && positive == 0)) ? 1 : 0;

fn co_has_changed(body_diff: int, req_a: int, req_b: int, any_diff: int) -> int =
  (body_diff != 0 || req_a != req_b || any_diff != 0) ? 1 : 0;

fn co_call_precond_eligible(exh: int, rlen: int, all_rt: int, all_pn: int, all_at: int) -> int =
  (exh == 0 && rlen > 0 && all_rt == 1 && all_pn == 1 && all_at == 1) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? co_is_numeric_type(s1) :
  ((op == 1) ? co_arith_weight(s1) :
  ((op == 2) ? co_is_comparison(s1) :
  ((op == 3) ? co_is_ring_op(s1) :
  ((op == 4) ? co_budget_ok(s1, s2) :
  ((op == 5) ? co_norm_eligible(s1, s2, s3) :
  ((op == 6) ? co_norm_accept(s1, s2, s3) :
  ((op == 7) ? co_short_circuit(s1, s2) :
  ((op == 8) ? co_if_branch(s1) :
  ((op == 9) ? co_assume_recurse(s1, s2) :
  ((op == 10) ? co_has_changed(s1, s2, s3, s4) :
  ((op == 11) ? co_call_precond_eligible(s1, s2, s3, s4, s5) : -1)))))))))));
