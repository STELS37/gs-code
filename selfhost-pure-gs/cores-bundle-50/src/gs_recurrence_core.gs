// Pure-GS additive polynomial recurrence & discrete antiderivative core
// Extracted from gs-code/src/native-recurrence.mjs (7,509 B, 152 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar

fn term_coeff_sum(old_c: int, val: int) -> int =
  old_c + val;

fn term_keep(new_c: int) -> int =
  (new_c != 0) ? 1 : 0;

fn same_terms_len(len_a: int, len_b: int) -> int =
  (len_a == len_b) ? 1 : 0;

fn fn_gate(has_fn: int, req_len: int, res_is_int: int, params_len: int, index: int, all_int: int, is_arith: int) -> int =
  (has_fn != 0 && req_len == 0 && res_is_int != 0 && params_len > index && all_int != 0 && is_arith != 0) ? 1 : 0;

fn acc_coeff_ok(slot: int, exp: int, coeff: int) -> int =
  (slot == 0 && exp == 1 && coeff == 1) ? 1 : 0;

fn slot_valid(slot: int, is_ignored: int) -> int =
  (slot != 0 && is_ignored == 0) ? 1 : 0;

fn degree_ok(deg: int) -> int =
  (deg >= 0 && deg <= 32) ? 1 : 0;

fn budget_ok(work: int, budget: int) -> int =
  (work <= budget) ? 1 : 0;

fn scale_skip(scale: int, is_arith: int) -> int =
  (scale == 1 || is_arith == 0) ? 1 : 0;

fn sum0(n: int) -> int =
  n;

fn sum1_num(n: int) -> int =
  n * (n - 1);

fn sum2_num(n: int) -> int =
  n * (n - 1) * (2 * n - 1);

fn sum3_num(n: int) -> int =
  n * n * (n - 1) * (n - 1);

fn delta_check(s_next: int, s_cur: int, denom: int, body_val: int, acc_val: int) -> int =
  ((s_next - s_cur) == denom * (body_val - acc_val)) ? 1 : 0;

fn zero_flags(has_exp0: int, has_exp1: int) -> int =
  ((has_exp0 == 0) ? 1 : 0) + ((has_exp1 == 0) ? 2 : 0);

fn stirling2_step(k: int, prev_k: int, prev_km1: int) -> int =
  k * prev_k + prev_km1;

fn falling_step(k: int, prev_j: int, prev_jm1: int) -> int =
  prev_jm1 - k * prev_j;

fn rc_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? 148 :
  ((op == 1) ? term_coeff_sum(s1, s2) :
  ((op == 2) ? term_keep(s1) :
  ((op == 3) ? same_terms_len(s1, s2) :
  ((op == 4) ? fn_gate(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 5) ? acc_coeff_ok(s1, s2, s3) :
  ((op == 6) ? slot_valid(s1, s2) :
  ((op == 7) ? degree_ok(s1) :
  budget_ok(s1, s2))))))));

fn rc_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 9) ? scale_skip(s1, s2) :
  ((op == 10) ? sum0(s1) :
  ((op == 11) ? sum1_num(s1) :
  ((op == 12) ? sum2_num(s1) :
  ((op == 13) ? sum3_num(s1) :
  ((op == 14) ? delta_check(s1, s2, s3, s4, s5) :
  ((op == 15) ? zero_flags(s1, s2) :
  ((op == 16) ? stirling2_step(s1, s2, s3) :
  ((op == 17) ? falling_step(s1, s2, s3) : -1))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 8) ? rc_lo(op, s1, s2, s3, s4, s5, s6, s7) : rc_hi(op, s1, s2, s3, s4, s5, s6, s7);
