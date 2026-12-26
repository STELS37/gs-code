fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn gcd_step_rem(a: int, b: int) -> int =
  (a < 0 || b <= 0) ? 0 :
  (1 + (a % b));

fn same_terms_len_ok(len_a: int, len_b: int) -> int =
  (len_a < 0 || len_b < 0) ? 0 :
  (len_a == len_b) ? 1 : 0;

fn balanced_sum_next_len(len: int) -> int =
  (len <= 0) ? 0 :
  (len == 1) ? 1 :
  ((len + 1) / 2);

fn term_coeff_emit_kind(xs_len: int, is_neg1: int, is_pos1: int) -> int =
  (xs_len < 0 || is_bool(is_neg1) == 0 || is_bool(is_pos1) == 0) ? 0 :
  (xs_len == 0) ? 1 :
  (is_neg1 == 1) ? 2 :
  (is_pos1 == 1) ? 3 : 4;

fn basis_tick_ok(work: int, delta: int, budget: int) -> int =
  (work < 0 || delta < 0 || budget < 0) ? 0 :
  ((work + delta) <= budget) ? 1 : 0;

fn additive_poly_fn_ok(has_fn: int, req_len: int, is_int_res: int, param_len: int, index: int, all_int_params: int) -> int =
  (is_bool(has_fn) == 0 || req_len < 0 || is_bool(is_int_res) == 0 || param_len < 0 || index < 0 || is_bool(all_int_params) == 0) ? 0 :
  (has_fn == 1 && req_len == 0 && is_int_res == 1 && param_len > index && all_int_params == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26501) ? (
    (op == 0) ? gcd_step_rem(a1, a2) :
    (op == 1) ? same_terms_len_ok(a1, a2) :
    (op == 2) ? balanced_sum_next_len(a1) :
    (op == 3) ? term_coeff_emit_kind(a1, a2, a3) :
    (op == 4) ? basis_tick_ok(a1, a2, a3) :
    (op == 5) ? additive_poly_fn_ok(a1, a2, a3, a4, a5, a6) : 0
  ) : 0;
