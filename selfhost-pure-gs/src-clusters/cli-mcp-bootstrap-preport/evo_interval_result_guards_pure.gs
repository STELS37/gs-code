// Pure-GS extraction: src/evolution.mjs:10046-10145 (finiteResult witness, translatedIntegers & translatedIntervalResult guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn witness_and_branch(left_dep: int, right_dep: int) -> int =
  left_dep == 0 ? 1 : (right_dep == 0 ? 2 : 0);

fn translated_int_route(op_code: int, a_has_base: int, b_has_base: int) -> int =
  op_code == 1 ? 1 :
  (op_code == 2 && a_has_base == 0) ? 2 :
  (op_code == 3 && a_has_base == 0) ? 3 :
  (op_code == 3 && b_has_base == 0) ? 4 :
  (op_code == 4 && b_has_base == 0) ? 5 : 0;

fn interval_eligible(is_int_baseline: int, has_guard: int, exclusions: int, ranges: int) -> int =
  (is_int_baseline != 0 && has_guard != 0 && exclusions >= 2 && ranges != 0) ? 1 : 0;

fn row_contract_ok(is_contract: int, guard_is_true: int) -> int =
  (is_contract != 0 && guard_is_true == 0) ? 0 : 1;

fn bound_accept_ok(has_bound: int, is_excluded: int, is_exact: int) -> int =
  (has_bound == 0 || (is_excluded != 0 && is_exact == 0)) ? 0 : 1;

fn guard_key_match(has_key: int, same_key: int) -> int =
  (has_key != 0 && same_key == 0) ? 0 : 1;

fn interval_nonempty(has_lower: int, has_upper: int, lower_val: int, upper_val: int) -> int =
  (has_lower != 0 && has_upper != 0 && lower_val > upper_val) ? 0 : 1;

fn emit_interval_before_hole(has_start: int, start_lt_val: int) -> int =
  (has_start == 0 || start_lt_val != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? witness_and_branch(a, b) :
  op == 1 ? translated_int_route(a, b, c) :
  op == 2 ? interval_eligible(a, b, c, d) :
  op == 3 ? row_contract_ok(a, b) :
  op == 4 ? bound_accept_ok(a, b, c) :
  op == 5 ? guard_key_match(a, b) :
  op == 6 ? interval_nonempty(a, b, c, d) :
  op == 7 ? emit_interval_before_hole(a, b) : 0;
