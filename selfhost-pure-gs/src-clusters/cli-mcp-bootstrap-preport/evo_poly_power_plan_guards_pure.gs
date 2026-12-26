fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn canonical_grid_len_ok(len: int) -> int =
  (len == 34) ? 1 : 0;

fn poly_power_dispatch(n_le_0: int, n_fits_u32: int) -> int =
  (is_bool(n_le_0) == 0 || is_bool(n_fits_u32) == 0) ? 0 :
  (n_le_0 == 1) ? 1 :
  (n_fits_u32 == 1) ? 2 : 3;

fn apply_poly_mode(data_len: int, r_eq_0: int, r_eq_1: int, r_fits_u32: int, fits_cap: int) -> int =
  (data_len < 0 || is_bool(r_eq_0) == 0 || is_bool(r_eq_1) == 0 ||
   is_bool(r_fits_u32) == 0 || is_bool(fits_cap) == 0) ? 0 :
  (data_len == 0 || r_eq_0 == 1) ? 0 :
  (r_eq_1 == 0 && r_fits_u32 == 1 && fits_cap == 1) ? 1 :
  (r_eq_1 == 1) ? 2 : 3;

fn const_poly_len_ok(poly_len: int) -> int =
  (poly_len >= 3) ? 1 : 0;

fn poly_power_plan_kind(is_const_rounds: int, period_found: int) -> int =
  (is_bool(is_const_rounds) == 0 || is_bool(period_found) == 0) ? 0 :
  (is_const_rounds == 1) ? 1 :
  (period_found == 1) ? 2 : 3;

fn chunk_count_min(capacity: int, remaining: int) -> int =
  (capacity <= 0 || remaining < 0) ? 0 :
  (remaining < capacity) ? remaining : capacity;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25801) ? (
    (op == 0) ? canonical_grid_len_ok(a1) :
    (op == 1) ? poly_power_dispatch(a1, a2) :
    (op == 2) ? apply_poly_mode(a1, a2, a3, a4, a5) :
    (op == 3) ? const_poly_len_ok(a1) :
    (op == 4) ? poly_power_plan_kind(a1, a2) :
    (op == 5) ? chunk_count_min(a1, a2) : 0
  ) : 0;
