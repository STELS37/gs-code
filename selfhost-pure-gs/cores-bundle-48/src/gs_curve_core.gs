// Pure-GS exact dyadic curve subdivision, flatness & viewport culling core
// Extracted from gs-code/src/native-curve.mjs (7,980 B, 157 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: cv_abs(n)
//   1: cv_same(ax, ay, bx, by)
//   2: cv_outside_neg(v0, v1, v2, v3)
//   3: cv_outside_pos(v0, v1, v2, v3, limit)
//   4: cv_collinear_pt(dx, dy, qx, qy, ax, ay)
//   5: cv_cubic_defect_ok(defect, den)                    // abs(d) <= 124*den
//   6: cv_cubic_next_den(den)                             // den * 8
//   7: cv_cubic_left_p1(a, b)                             // 4 * (a + b)
//   8: cv_cubic_left_p0(a)                                // 8 * a
//   9: cv_rational_den(wa, wb, wc)                        // wa * wb * wc
//  10: cv_rational_flat_axis(a, wa, b, wb, c, wc)         // abs(...) <= 62*den
//  11: cv_rational_split_p1(a, b)                         // 2 * (a + b)
//  12: cv_rational_split_p0(a)                            // 4 * a
//  13: cv_fit_is_width(w, lh, h, lw)                      // w*lh <= h*lw
//  14: cv_ellipse_empty(x0, y0, x1, y1)                   // x0>=x1 || y0>=y1
//  15: cv_path_reuse_ok(kind_eq, len_eq, all_same)

fn cv_abs(n: int) -> int =
  (n < 0) ? -n : n;

fn cv_same(ax: int, ay: int, bx: int, by: int) -> int =
  (ax == bx && ay == by) ? 1 : 0;

fn cv_outside_neg(v0: int, v1: int, v2: int, v3: int) -> int =
  (v0 < 0 && v1 < 0 && v2 < 0 && v3 < 0) ? 1 : 0;

fn cv_outside_pos(v0: int, v1: int, v2: int, v3: int, limit: int) -> int =
  (v0 > limit && v1 > limit && v2 > limit && v3 > limit) ? 1 : 0;

fn cv_collinear_pt(dx: int, dy: int, qx: int, qy: int, ax: int, ay: int) -> int =
  (dx == 0 && dy == 0) ? ((qx - ax == 0 && qy - ay == 0) ? 1 : 0) :
  ((dx * (qy - ay) == dy * (qx - ax) &&
    (qx - ax) * dx + (qy - ay) * dy >= 0 &&
    (qx - ax) * dx + (qy - ay) * dy <= dx * dx + dy * dy) ? 1 : 0);

fn cv_cubic_defect_ok(defect: int, den: int) -> int =
  (cv_abs(defect) <= 124 * den) ? 1 : 0;

fn cv_cubic_next_den(den: int) -> int =
  den * 8;

fn cv_cubic_left_p1(a: int, b: int) -> int =
  4 * (a + b);

fn cv_cubic_left_p0(a: int) -> int =
  8 * a;

fn cv_rational_den(wa: int, wb: int, wc: int) -> int =
  wa * wb * wc;

fn cv_rational_flat_axis(a: int, wa: int, b: int, wb: int, c: int, wc: int) -> int =
  (cv_abs(2 * b * wa * wc - a * wb * wc - c * wa * wb) <= 62 * wa * wb * wc) ? 1 : 0;

fn cv_rational_split_p1(a: int, b: int) -> int =
  2 * (a + b);

fn cv_rational_split_p0(a: int) -> int =
  4 * a;

fn cv_fit_is_width(w: int, lh: int, h: int, lw: int) -> int =
  (w * lh <= h * lw) ? 1 : 0;

fn cv_ellipse_empty(x0: int, y0: int, x1: int, y1: int) -> int =
  (x0 >= x1 || y0 >= y1) ? 1 : 0;

fn cv_path_reuse_ok(kind_eq: int, len_eq: int, all_same: int) -> int =
  (kind_eq != 0 && len_eq != 0 && all_same != 0) ? 1 : 0;

fn cv_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? cv_abs(s1) :
  ((op == 1) ? cv_same(s1, s2, s3, s4) :
  ((op == 2) ? cv_outside_neg(s1, s2, s3, s4) :
  ((op == 3) ? cv_outside_pos(s1, s2, s3, s4, s5) :
  ((op == 4) ? cv_collinear_pt(s1, s2, s3, s4, s5, s6) :
  ((op == 5) ? cv_cubic_defect_ok(s1, s2) :
  ((op == 6) ? cv_cubic_next_den(s1) : cv_cubic_left_p1(s1, s2)))))));

fn cv_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 8) ? cv_cubic_left_p0(s1) :
  ((op == 9) ? cv_rational_den(s1, s2, s3) :
  ((op == 10) ? cv_rational_flat_axis(s1, s2, s3, s4, s5, s6) :
  ((op == 11) ? cv_rational_split_p1(s1, s2) :
  ((op == 12) ? cv_rational_split_p0(s1) :
  ((op == 13) ? cv_fit_is_width(s1, s2, s3, s4) :
  ((op == 14) ? cv_ellipse_empty(s1, s2, s3, s4) :
  ((op == 15) ? cv_path_reuse_ok(s1, s2, s3) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? cv_lo(op, s1, s2, s3, s4, s5, s6) : cv_hi(op, s1, s2, s3, s4, s5, s6);
