// Pure-GS linear-certificate branch saturation, budget & derivation-checker core
// Extracted from gs-code/src/native-linear-certificate.mjs (8,379 B, 184 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn lc_is_index(x: int, n: int) -> int =
  (x < n) ? 1 : 0;

fn lc_known(has_fact: int, fact_val: int, positive: int) -> int =
  (has_fact == 0) ? 0 :
    ((fact_val == positive) ? 1 : 2);

fn lc_fact_conflict(has_fact: int, fact_val: int, positive: int) -> int =
  (has_fact == 1) ? ((fact_val != positive) ? 1 : 0) : 0;

fn lc_bool_conflict(has_val: int, val: int, positive: int) -> int =
  (has_val == 1) ? ((val != positive) ? 1 : 0) : 0;

fn lc_and_or_mode(is_and: int, positive: int) -> int =
  (is_and == positive) ? 1 : 0;

fn lc_choice_action(satisfied: int, unknown_len: int) -> int =
  (satisfied == 1) ? 1 :
    ((unknown_len == 0) ? 0 :
      ((unknown_len == 1) ? 2 : 3));

fn lc_choice_better(selected_neg: int, unknown_len: int, best_len: int) -> int =
  (selected_neg == 1) ? 1 :
    ((unknown_len < best_len) ? 1 : 0);

fn lc_branch_yield(dead: int, split: int) -> int =
  (dead == 0) ? ((split == 0) ? 1 : 0) : 0;

fn lc_tick_ok(work: int, add_n: int, max_work: int, timed_out: int) -> int =
  (timed_out == 1) ? 0 :
    (((work + add_n) <= max_work) ? 1 : 0);

fn lc_bits_ok(bits: int, max_bits: int) -> int =
  (bits <= max_bits) ? 1 : 0;

fn lc_bounded_cost(bits: int) -> int =
  (bits == 0) ? 1 :
    ((bits <= 64) ? 2 :
      ((bits <= 128) ? 3 :
        ((bits <= 192) ? 4 :
          ((bits <= 256) ? 5 :
            ((bits <= 320) ? 6 :
              ((bits <= 384) ? 7 :
                ((bits <= 448) ? 8 :
                  ((bits <= 512) ? 9 : 10))))))));

fn lc_proof_shape_ok(has_proof: int, steps_arr: int, steps_len: int, remaining_work: int) -> int =
  (has_proof == 1) ?
    ((steps_arr == 1) ? ((steps_len <= remaining_work) ? 1 : 0) : 0) : 0;

fn lc_divide_step_ok(step_len: int, idx: int, rows_len: int, divisor: int) -> int =
  (step_len != 2) ? 0 :
    ((idx >= rows_len) ? 0 :
      ((divisor > 1) ? 1 : 0));

fn lc_elim_step_ok(step_len: int, i1: int, i2: int, rows_len: int, pivot: int, width: int, x_pos: int, y_pos: int) -> int =
  (step_len != 4) ? 0 :
    ((i1 >= rows_len) ? 0 :
      ((i2 >= rows_len) ? 0 :
        ((pivot >= width) ? 0 :
          ((x_pos == 1) ? ((y_pos == 1) ? 1 : 0) : 0))));

fn lc_elim_comb(x: int, v: int, y: int, nv: int) -> int =
  (x * v) + (y * nv);

fn lc_contradiction_ok(idx: int, rows_len: int, b_neg: int, any_a_nonzero: int) -> int =
  (idx >= rows_len) ? 0 :
    ((b_neg != 1) ? 0 :
      ((any_a_nonzero == 0) ? 1 : 0));

fn lc_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? lc_is_index(a, b) :
    ((op == 1) ? lc_known(a, b, c) :
      ((op == 2) ? lc_fact_conflict(a, b, c) :
        ((op == 3) ? lc_bool_conflict(a, b, c) :
          ((op == 4) ? lc_and_or_mode(a, b) :
            ((op == 5) ? lc_choice_action(a, b) :
              ((op == 6) ? lc_choice_better(a, b, c) :
                lc_branch_yield(a, b)))))));

fn lc_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? lc_tick_ok(a, b, c, d) :
    ((op == 9) ? lc_bits_ok(a, b) :
      ((op == 10) ? lc_bounded_cost(a) :
        ((op == 11) ? lc_proof_shape_ok(a, b, c, d) :
          ((op == 12) ? lc_divide_step_ok(a, b, c, d) :
            ((op == 13) ? ((a != 4) ? 0 : ((b >= d) ? 0 : ((c >= d) ? 0 : ((e >= f) ? 0 : ((g == 1) ? 1 : 0))))) :
              ((op == 14) ? lc_elim_comb(a, b, c, d) :
                ((op == 15) ? lc_contradiction_ok(a, b, c, d) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? lc_dispatch_lo(op, a, b, c, d) : lc_dispatch_hi(op, a, b, c, d, e, f, g);
