fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn fixed_residue_const_ok(scale: int, period: int, constant: int) -> int =
  (scale <= 0 || period <= 0 || constant < 0) ? 0 :
  ((constant % scale) != 0) ? 0 :
  (((constant / scale) % period) + 1);

fn partition_work_ok(work: int, terms_len: int) -> int =
  (work < 0 || terms_len < 0) ? 0 :
  ((work + 1 + terms_len) <= 4096) ? 1 : 0;

fn select_residues_mode(two_pow: int, odd_part: int) -> int =
  (two_pow <= 0 || odd_part <= 0) ? 0 :
  (two_pow == 1 || odd_part == 1) ? 1 : 2;

fn entry_const_eval(is_lt: int, c_is_neg: int, c_is_zero: int, truth: int) -> int =
  (is_bool(is_lt) == 0 || is_bool(c_is_neg) == 0 || is_bool(c_is_zero) == 0 || is_bool(truth) == 0) ? 0 :
  (is_lt == 1) ? ((c_is_neg == truth) ? 2 : 1) :
  ((c_is_zero == truth) ? 2 : 1);

fn entry_eq_divisible(rem_zero: int, truth: int) -> int =
  (is_bool(rem_zero) == 0 || is_bool(truth) == 0) ? 0 :
  (rem_zero == 1) ? 1 :
  (truth == 0) ? 2 : 3;

fn cover_entries_work_ok(active_len: int, work: int) -> int =
  (active_len <= 0 || work < 0) ? 0 :
  ((work + 1) <= 4096) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26001) ? (
    (op == 0) ? fixed_residue_const_ok(a1, a2, a3) :
    (op == 1) ? partition_work_ok(a1, a2) :
    (op == 2) ? select_residues_mode(a1, a2) :
    (op == 3) ? entry_const_eval(a1, a2, a3, a4) :
    (op == 4) ? entry_eq_divisible(a1, a2) :
    (op == 5) ? cover_entries_work_ok(a1, a2) : 0
  ) : 0;
