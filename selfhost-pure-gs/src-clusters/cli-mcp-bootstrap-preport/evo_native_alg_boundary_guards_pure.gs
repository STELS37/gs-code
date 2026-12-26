fn alg_cached_moment_ok(has_moment: int, has_unadmitted: int) -> int =
  (has_moment != 0 && has_unadmitted != 0) ? 0 : 1;

fn alg_tick_ok(work: int) -> int =
  work <= 8192 ? 1 : 0;

fn alg_coords_cap_ok(coords_len: int) -> int =
  coords_len < 64 ? 1 : 0;

fn alg_intervals_cap_ok(intervals_len: int) -> int =
  intervals_len < 32 ? 1 : 0;

fn alg_boundary_pos_delta(slope: int, at: int, threshold: int) -> int =
  (slope > 0 && at < threshold) ? ((threshold - at + slope - 1) / slope) : 0;

fn alg_boundary_neg_delta(abs_slope: int, at: int, threshold: int) -> int =
  (abs_slope > 0 && at >= threshold) ? ((at - threshold) / abs_slope + 1) : 0;

fn alg_affine_pow_ok(powers_len: int, p0: int, p1: int) -> int =
  (powers_len == 0 || (powers_len == 2 && p0 == 0 && p1 == 1)) ? 1 : 0;

fn alg_read_in_bounds(at: int, length: int) -> int =
  at < length ? 1 : 0;

fn evo_alg_boundary(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? alg_cached_moment_ok(a, b) :
  (op == 1 ? alg_tick_ok(a) :
  (op == 2 ? alg_coords_cap_ok(a) :
  (op == 3 ? alg_intervals_cap_ok(a) :
  (op == 4 ? alg_boundary_pos_delta(a, b, c) :
  (op == 5 ? alg_boundary_neg_delta(a, b, c) :
  (op == 6 ? alg_affine_pow_ok(a, b, c) :
  alg_read_in_bounds(a, b))))))));
