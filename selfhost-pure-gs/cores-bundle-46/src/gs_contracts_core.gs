// Pure-GS portable finite-domain contract IR & budget validator core
// Extracted from gs-code/src/contracts.mjs (8,737 B, 173 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ct_cmp(a, b)                                     // -1/0/1
//   1: ct_depth_ok(depth)                               // depth <= 128
//   2: ct_type_valid(type_code)                         // 0=int,1=bool,2=string
//   3: ct_require_type(actual, expected)
//   4: ct_if_types_ok(when_t, then_t, else_t)           // when==bool && then==else
//   5: ct_op_arity_ok(op_kind, len)                     // 0=unary(1), 1=binary(2)
//   6: ct_eval_arith(op_kind, x, y)                     // 0=add,1=sub,2=mul
//   7: ct_eval_cmp(op_kind, x, y)                       // 0=lt,1=lte,2=gt,3=gte,4=eq,5=ne
//   8: ct_eval_bool(op_kind, a, b)                      // 0=not,1=and,2=or
//   9: ct_outcome_if_ok(when_t)                         // when==bool
//  10: ct_contract_header_ok(schema_ok, ops_len, max_c)
//  11: ct_op_decl_ok(id_ok, not_dup, res_type_ok)
//  12: ct_input_decl_ok(id_ok, not_dup, t_ok, vals_l, nodup_v)
//  13: ct_case_budget_ok(count, vals_l, max_c, cases_l)
//  14: ct_case_budget_next(count, vals_l, max_c, cases_l)
//  15: ct_receipt_match(plan_ok, hash_eq, is_arr)

fn ct_cmp(a: int, b: int) -> int =
  (a < b) ? -1 : ((a > b) ? 1 : 0);

fn ct_depth_ok(depth: int) -> int =
  (depth <= 128) ? 1 : 0;

fn ct_type_valid(tc: int) -> int =
  (tc == 0 || tc == 1 || tc == 2) ? 1 : 0;

fn ct_require_type(actual: int, expected: int) -> int =
  (actual == expected) ? 1 : 0;

fn ct_if_types_ok(when_t: int, then_t: int, else_t: int) -> int =
  (when_t == 1 && else_t == then_t) ? 1 : 0;

fn ct_op_arity_ok(op_kind: int, len: int) -> int =
  (op_kind == 0) ? ((len == 1) ? 1 : 0) :
  ((op_kind == 1) ? ((len == 2) ? 1 : 0) : 0);

fn ct_eval_arith(op_kind: int, x: int, y: int) -> int =
  (op_kind == 0) ? x + y :
  ((op_kind == 1) ? x - y :
  ((op_kind == 2) ? x * y : -1));

fn ct_eval_cmp(op_kind: int, x: int, y: int) -> int =
  (op_kind == 0) ? ((x < y) ? 1 : 0) :
  ((op_kind == 1) ? ((x <= y) ? 1 : 0) :
  ((op_kind == 2) ? ((x > y) ? 1 : 0) :
  ((op_kind == 3) ? ((x >= y) ? 1 : 0) :
  ((op_kind == 4) ? ((x == y) ? 1 : 0) :
  ((op_kind == 5) ? ((x != y) ? 1 : 0) : -1)))));

fn ct_eval_bool(op_kind: int, a: int, b: int) -> int =
  (op_kind == 0) ? ((a == 0) ? 1 : 0) :
  ((op_kind == 1) ? ((a != 0 && b != 0) ? 1 : 0) :
  ((op_kind == 2) ? ((a != 0 || b != 0) ? 1 : 0) : -1));

fn ct_outcome_if_ok(when_t: int) -> int =
  (when_t == 1) ? 1 : 0;

fn ct_contract_header_ok(schema_ok: int, ops_len: int, max_c: int) -> int =
  (schema_ok != 0 && ops_len >= 1 && max_c >= 1) ? 1 : 0;

fn ct_op_decl_ok(id_ok: int, not_dup: int, res_type_ok: int) -> int =
  (id_ok != 0 && not_dup != 0 && res_type_ok != 0) ? 1 : 0;

fn ct_input_decl_ok(id_ok: int, not_dup: int, t_ok: int, vals_l: int, nodup_v: int) -> int =
  (id_ok != 0 && not_dup != 0 && t_ok != 0 && vals_l >= 1 && nodup_v != 0) ? 1 : 0;

fn ct_case_budget_ok(count: int, vals_l: int, max_c: int, cases_l: int) -> int =
  (count * vals_l <= max_c - cases_l) ? 1 : 0;

fn ct_case_budget_next(count: int, vals_l: int, max_c: int, cases_l: int) -> int =
  (count * vals_l <= max_c - cases_l) ? count * vals_l : -1;

fn ct_receipt_match(plan_ok: int, hash_eq: int, is_arr: int) -> int =
  (plan_ok != 0 && hash_eq != 0 && is_arr != 0) ? 1 : 0;

fn ct_lo(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 0) ? ct_cmp(s1, s2) :
  ((op == 1) ? ct_depth_ok(s1) :
  ((op == 2) ? ct_type_valid(s1) :
  ((op == 3) ? ct_require_type(s1, s2) :
  ((op == 4) ? ct_if_types_ok(s1, s2, s3) :
  ((op == 5) ? ct_op_arity_ok(s1, s2) :
  ((op == 6) ? ct_eval_arith(s1, s2, s3) : ct_eval_cmp(s1, s2, s3)))))));

fn ct_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 8) ? ct_eval_bool(s1, s2, s3) :
  ((op == 9) ? ct_outcome_if_ok(s1) :
  ((op == 10) ? ct_contract_header_ok(s1, s2, s3) :
  ((op == 11) ? ct_op_decl_ok(s1, s2, s3) :
  ((op == 12) ? ct_input_decl_ok(s1, s2, s3, s4, s5) :
  ((op == 13) ? ct_case_budget_ok(s1, s2, s3, s4) :
  ((op == 14) ? ct_case_budget_next(s1, s2, s3, s4) :
  ((op == 15) ? ct_receipt_match(s1, s2, s3) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? ct_lo(op, s1, s2, s3) : ct_hi(op, s1, s2, s3, s4, s5);
