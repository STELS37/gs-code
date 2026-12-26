fn min2(a: int, b: int) -> int = a < b ? a : b;

fn aligned_allowance(budget: int) -> int =
  min2(65536, budget / 8);

fn aligned_admit(enabled: int, arrays_len: int, bindings_bytes: int, budget: int, storage_ok: int) -> int =
  enabled == 1 ? (arrays_len > 0 ? (storage_ok == 1 ? (bindings_bytes <= aligned_allowance(budget) ? 1 : 0) : 0) : 0) : 0;

fn aligned_poly_term_kind(powers_len: int, p0: int, p1: int) -> int =
  powers_len == 0 ? 1 : (powers_len == 2 ? (p0 == 0 ? (p1 == 1 ? 2 : 0) : 0) : 0);

fn aligned_index_valid(has_other_var: int, has_child_bad: int) -> int =
  has_other_var == 0 ? (has_child_bad == 0 ? 1 : 0) : 0;

fn aligned_fallback_valid(has_unbound_var: int, has_child_bad: int, val_bytes: int, budget: int) -> int =
  has_unbound_var == 0 ? (has_child_bad == 0 ? (val_bytes <= aligned_allowance(budget) ? 1 : 0) : 0) : 0;

fn aligned_fixed_present(slope: int, offset: int, length: int) -> int =
  slope == 0 ? (offset < length ? 2 : 1) : 0;

fn aligned_fixed_bytes_ok(actual_bytes: int, budget: int) -> int =
  actual_bytes <= aligned_allowance(budget) ? 1 : 0;

fn aligned_scalar_type(type_code: int) -> int =
  type_code >= 1 ? (type_code <= 3 ? 1 : 0) : 0;

fn aligned_capture_ok(is_persist: int, is_frozen_arr: int) -> int =
  is_persist == 1 ? 1 : (is_frozen_arr == 1 ? 1 : 0);

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? aligned_allowance(a) :
  op == 1 ? aligned_admit(a, b, c, d, e) :
  op == 2 ? aligned_poly_term_kind(a, b, c) :
  op == 3 ? aligned_index_valid(a, b) :
  op == 4 ? aligned_fallback_valid(a, b, c, d) :
  op == 5 ? aligned_fixed_present(a, b, c) :
  op == 6 ? aligned_fixed_bytes_ok(a, b) :
  op == 7 ? aligned_scalar_type(a) :
  op == 8 ? aligned_capture_ok(a, b) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e);
