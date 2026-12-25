// Pure-GS native proof interface quotient & integer row math core
// Extracted from gs-code/src/native-proof.mjs (lines 30-160 of 310,624 B, 5,669 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) inside 16-scalar frame -> 1 signed i64 scalar
//
// Ops:
//   0: pi_work_ok(work, delta, max_work)
//   1: pi_conj_action(seen, is_and, is_lit_true)
//   2: pi_canon_op_code(op_code)           // 0=lt,1=lte,2=gt,3=gte,4=eq,5=ne
//   3: pi_canon_flip_args(op_code, lhs_gt_rhs)
//   4: pi_is_ring_op(op_code)              // 0=neg,1=add,2=sub,3=mul
//   5: pi_poly_keep_var(is_int, is_literal, is_ring)
//   6: pi_has_invoc_syntax_only(has_invoc)
//   7: pi_abs_flag(is_neg, mag)
//   8: pi_gcd(a, b)
//   9: pi_ceil_div(a, b)
//  10: pi_row_const_only(has_terms, const_le_zero)
//  11: pi_row_push_const(c_is_zero)
//  12: pi_bool_literal(is_lit, is_bool, val)
//  13: pi_cmp_order(a_lt_b, a_gt_b)
//  14: pi_exec_hash_mode(is_graph)
//  15: pi_plan_cache_hit(has_prev)

fn pi_work_ok(work: int, delta: int, max_work: int) -> int =
  (work + delta <= max_work) ? 1 : 0;

fn pi_conj_action(seen: int, is_and: int, is_lit_true: int) -> int =
  (seen == 1 || is_lit_true == 1) ? 0 : ((is_and == 1) ? 1 : 2);

fn pi_canon_op_code(op_code: int) -> int =
  (op_code == 2) ? 0 : ((op_code == 3) ? 1 : op_code);

fn pi_canon_flip_args(op_code: int, lhs_gt_rhs: int) -> int =
  (op_code == 2 || op_code == 3 || ((op_code == 4 || op_code == 5) && lhs_gt_rhs == 1)) ? 1 : 0;

fn pi_is_ring_op(op_code: int) -> int =
  (op_code >= 0 && op_code <= 3) ? 1 : 0;

fn pi_poly_keep_var(is_int: int, is_literal: int, is_ring: int) -> int =
  (is_int == 0 || is_literal == 1) ? 0 : ((is_ring == 1) ? 1 : 2);

fn pi_has_invoc_syntax_only(has_invoc: int) -> int =
  (has_invoc == 1) ? 1 : 0;

fn pi_abs_flag(is_neg: int, mag: int) -> int =
  (is_neg == 1) ? mag : mag;

fn pi_div_rem(a: int, b: int, s: int) -> int =
  (a >= b * s) ? (a - b * s) : a;

fn pi_div_q(a: int, b: int, s: int, q: int) -> int =
  (a >= b * s) ? (q + s) : q;

fn pi_div(a: int, b: int) -> int =
  (b == 0) ? 0 :
  let r0 = a in let q0 = 0 in
  let r1 = pi_div_rem(r0, b, 32768) in let q1 = pi_div_q(r0, b, 32768, q0) in
  let r2 = pi_div_rem(r1, b, 16384) in let q2 = pi_div_q(r1, b, 16384, q1) in
  let r3 = pi_div_rem(r2, b, 8192) in let q3 = pi_div_q(r2, b, 8192, q2) in
  let r4 = pi_div_rem(r3, b, 4096) in let q4 = pi_div_q(r3, b, 4096, q3) in
  let r5 = pi_div_rem(r4, b, 2048) in let q5 = pi_div_q(r4, b, 2048, q4) in
  let r6 = pi_div_rem(r5, b, 1024) in let q6 = pi_div_q(r5, b, 1024, q5) in
  let r7 = pi_div_rem(r6, b, 512) in let q7 = pi_div_q(r6, b, 512, q6) in
  let r8 = pi_div_rem(r7, b, 256) in let q8 = pi_div_q(r7, b, 256, q7) in
  let r9 = pi_div_rem(r8, b, 128) in let q9 = pi_div_q(r8, b, 128, q8) in
  let r10 = pi_div_rem(r9, b, 64) in let q10 = pi_div_q(r9, b, 64, q9) in
  let r11 = pi_div_rem(r10, b, 32) in let q11 = pi_div_q(r10, b, 32, q10) in
  let r12 = pi_div_rem(r11, b, 16) in let q12 = pi_div_q(r11, b, 16, q11) in
  let r13 = pi_div_rem(r12, b, 8) in let q13 = pi_div_q(r12, b, 8, q12) in
  let r14 = pi_div_rem(r13, b, 4) in let q14 = pi_div_q(r13, b, 4, q13) in
  let r15 = pi_div_rem(r14, b, 2) in let q15 = pi_div_q(r14, b, 2, q14) in
  pi_div_q(r15, b, 1, q15);

fn pi_mod(a: int, b: int) -> int =
  (b == 0) ? 0 : (a - pi_div(a, b) * b);

fn pi_gcd(a: int, b: int) -> int =
  let a1 = (b == 0) ? a : b in let b1 = (b == 0) ? 0 : pi_mod(a, b) in
  let a2 = (b1 == 0) ? a1 : b1 in let b2 = (b1 == 0) ? 0 : pi_mod(a1, b1) in
  let a3 = (b2 == 0) ? a2 : b2 in let b3 = (b2 == 0) ? 0 : pi_mod(a2, b2) in
  let a4 = (b3 == 0) ? a3 : b3 in let b4 = (b3 == 0) ? 0 : pi_mod(a3, b3) in
  let a5 = (b4 == 0) ? a4 : b4 in let b5 = (b4 == 0) ? 0 : pi_mod(a4, b4) in
  let a6 = (b5 == 0) ? a5 : b5 in let b6 = (b5 == 0) ? 0 : pi_mod(a5, b5) in
  let a7 = (b6 == 0) ? a6 : b6 in let b7 = (b6 == 0) ? 0 : pi_mod(a6, b6) in
  let a8 = (b7 == 0) ? a7 : b7 in let b8 = (b7 == 0) ? 0 : pi_mod(a7, b7) in
  let a9 = (b8 == 0) ? a8 : b8 in let b9 = (b8 == 0) ? 0 : pi_mod(a8, b8) in
  let a10 = (b9 == 0) ? a9 : b9 in let b10 = (b9 == 0) ? 0 : pi_mod(a9, b9) in
  (b10 == 0) ? a10 : b10;

fn pi_ceil_div(a: int, b: int) -> int =
  (b == 0) ? 0 : (let q = pi_div(a, b) in ((a > 0 && (a - q * b) > 0) ? (q + 1) : q));

fn pi_row_const_only(has_terms: int, const_le_zero: int) -> int =
  (has_terms == 1) ? 2 : ((const_le_zero == 1) ? 1 : 0);

fn pi_row_push_const(c_is_zero: int) -> int =
  (c_is_zero == 1) ? 0 : 1;

fn pi_bool_literal(is_lit: int, is_bool: int, val: int) -> int =
  (is_lit == 1 && is_bool == 1) ? ((val == 1) ? 1 : 0) : 2;

fn pi_cmp_order(a_lt_b: int, a_gt_b: int) -> int =
  (a_lt_b == 1) ? (0 - 1) : ((a_gt_b == 1) ? 1 : 0);

fn pi_exec_hash_mode(is_graph: int) -> int =
  (is_graph == 1) ? 1 : 0;

fn pi_plan_cache_hit(has_prev: int) -> int =
  (has_prev == 1) ? 1 : 0;

fn pi_lo(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 0) ? pi_work_ok(s1, s2, s3) :
  ((op == 1) ? pi_conj_action(s1, s2, s3) :
  ((op == 2) ? pi_canon_op_code(s1) :
  ((op == 3) ? pi_canon_flip_args(s1, s2) :
  ((op == 4) ? pi_is_ring_op(s1) :
  ((op == 5) ? pi_poly_keep_var(s1, s2, s3) :
  ((op == 6) ? pi_has_invoc_syntax_only(s1) :
  pi_abs_flag(s1, s2)))))));

fn pi_hi(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 8) ? pi_gcd(s1, s2) :
  ((op == 9) ? pi_ceil_div(s1, s2) :
  ((op == 10) ? pi_row_const_only(s1, s2) :
  ((op == 11) ? pi_row_push_const(s1) :
  ((op == 12) ? pi_bool_literal(s1, s2, s3) :
  ((op == 13) ? pi_cmp_order(s1, s2) :
  ((op == 14) ? pi_exec_hash_mode(s1) :
  ((op == 15) ? pi_plan_cache_hit(s1) : (0 - 99))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op >= 0 && op <= 7) ? pi_lo(op, s1, s2, s3) :
  pi_hi(op, s1, s2, s3);
