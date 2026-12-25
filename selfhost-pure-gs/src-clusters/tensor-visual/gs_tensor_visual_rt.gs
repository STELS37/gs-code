// Pure-GS Zero-Libc Unified Runtime for tensor-visual cluster
// Covers 9 domains (33 deterministic ops: 0..32) + op 99 selftest:
//   vector (0..2), layout (3..7), curve (8..11), affine (12..17),
//   linear (18..20), raster-pixels (21..24), raster-geometry (25..27),
//   tensor (28..30), vector-fold (31..32), selftest (99).
// Compiler: gs_driver_p3.elf --det-compile --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.

// --- vector (0..2) ---
fn tv_vec_coord(val:int, lim:int) -> int =
  (lim < 0) ? (0 - 1) : (val < 0) ? 0 : (val > lim) ? lim : val;

fn tv_vec_lower(a:int, b:int) -> int = (a <= b) ? a : b;
fn tv_vec_upper(a:int, b:int) -> int = (a >= b) ? a : b;

// --- layout (3..7) ---
fn tv_grid_min() -> int = 220;
fn tv_grid_gap() -> int = 16;

fn tv_grid_required(cols:int, minw:int, gap:int) -> int =
  (cols < 1) ? (0 - 1) :
  (minw < 1) ? (0 - 1) :
  (gap < 0) ? (0 - 1) :
  ((cols * (minw + gap)) - gap);

fn tv_grid_span(req:int, cols:int) -> int =
  (req < 1) ? (0 - 1) :
  (cols < 1) ? (0 - 1) :
  (req <= cols) ? req : cols;

fn tv_grid_skip(cur:int, sp:int, cols:int) -> int =
  (cur < 0) ? (0 - 1) :
  (cur >= cols) ? (0 - 1) :
  (sp < 1) ? (0 - 1) :
  (sp > cols) ? (0 - 1) :
  ((cur + sp) <= cols) ? 0 : (cols - cur);

// --- curve (8..11) ---
fn tv_curve_defect(p0:int, p1:int, p2:int) -> int =
  ((3 * p1) - (2 * p0)) - p2;

fn tv_curve_mid(p0:int, p1:int, p2:int, p3:int) -> int =
  ((p0 + p1) + (2 * (p1 + p2))) + (p2 + p3);

fn tv_curve_chord_diff(p0:int, p1:int, p2:int, p3:int, p4:int, p5:int) -> int =
  (p4 * p5) * ((p5 * tv_curve_defect(p0, p1, p3)) + (p4 * tv_curve_defect(p3, p2, p0)));

fn tv_curve_quad_mid(p0:int, p1:int, p2:int) -> int =
  (p0 + p1) + (p1 + p2);

// --- affine (12..17) ---
fn tv_affine_comp(p0:int, p1:int, p2:int, p3:int, p4:int) -> int =
  ((p0 * p2) + (p1 * p3)) + (1048576 * p4);

fn tv_affine_det(p0:int, p1:int, p2:int, p3:int) -> int =
  (p0 * p3) - (p1 * p2);

fn tv_circle_x(p0:int, p1:int) -> int = (p1 - p0) * (p1 + p0);
fn tv_circle_y(p0:int, p1:int) -> int = (p0 * p1) + (p0 * p1);
fn tv_circle_den(p0:int, p1:int) -> int = (p1 * p1) + (p0 * p0);

fn tv_circle_radius(p0:int, p1:int) -> int =
  let cx = tv_circle_x(p0, p1) in
  let cy = tv_circle_y(p0, p1) in
  (cx * cx) + (cy * cy);

// --- linear (18..20) ---
fn tv_signed(abs_v:int, is_neg:int) -> int =
  (is_neg != 0) ? (0 - abs_v) : abs_v;

fn tv_linear_comb(x:int, y:int, a:int, b:int) -> int =
  (x * a) + (y * b);

fn tv_affine_const_le(abs_v:int, is_neg:int) -> int =
  (tv_signed(abs_v, is_neg) <= 0) ? 1 : 0;

fn tv_eq_bounds_decide(has_lo:int, lo_abs:int, lo_neg:int, has_hi:int, hi_abs:int, hi_neg:int) -> int =
  let lo = tv_signed(lo_abs, lo_neg) in
  let hi = tv_signed(hi_abs, hi_neg) in
  (has_lo != 0 && lo > 0) ? 0 :
  (has_hi != 0 && hi < 0) ? 0 :
  (has_lo != 0 && has_hi != 0 && lo == 0 && hi == 0) ? 1 : 2;

// --- raster-pixels (21..24) ---
fn tv_rp_const(sel:int) -> int =
  (sel == 0) ? 65536 :
  (sel == 1) ? 4096 :
  (sel == 2) ? 16384 :
  (sel == 3) ? 256 :
  (sel == 4) ? 7 :
  (sel == 5) ? 1792 :
  (sel == 6) ? 6912 :
  (sel == 7) ? 12224 :
  (sel == 8) ? 1024 :
  (sel == 9) ? 768 : (0 - 1);

fn tv_rp_paint_mode(has_pt:int, has_wr:int, has_axis:int, alpha:int) -> int =
  (has_pt == 1) ? 3 :
  (has_wr == 1) ? 2 :
  (has_axis == 1) ? 2 :
  (alpha == 255) ? 0 : 1;

fn tv_rp_needs_flush(n:int, mode:int, phase_end:int, count:int) -> int =
  (n == 256 || (mode >= 2 && (phase_end + count) > 12224)) ? 1 : 0;

fn tv_rp_palette_off(t:int) -> int =
  (t >= 0 && t < 256) ? (23552 + t * 4) : (0 - 1);

// --- raster-geometry (25..27) ---
fn tv_rg_span_x(band_x:int, seg:int, x:int) -> int =
  band_x + seg * 64 + x;

fn tv_rg_should_merge(has_prev:int, prev_end:int, start:int) -> int =
  (has_prev == 1 && prev_end == start) ? 1 : 0;

fn tv_rg_combine_u16(lo:int, hi:int) -> int =
  (lo >= 0 && lo <= 65535 && hi >= 0 && hi <= 65535) ? (lo + hi * 65536) : (0 - 1);

// --- tensor (28..30) ---
fn tv_tensor_shape_elems(d0:int, d1:int) -> int =
  (d0 > 0 && d1 > 0) ? (d0 * d1) : 0;

fn tv_tensor_broadcast_dim(x:int, y:int) -> int =
  (x == y) ? x : (x == 1) ? y : (y == 1) ? x : 0;

fn tv_tensor_matmul_elems(m:int, k1:int, k2:int, n:int) -> int =
  (k1 == k2 && m > 0 && k1 > 0 && n > 0) ? (m * n) : 0;

// --- vector-fold (31..32) ---
fn tv_vf_budget_ok(work:int, n:int) -> int =
  (work + n <= 100000) ? 1 : 0;

fn tv_vf_dispatch_mode(n:int, start:int, zero_m:int, const_t:int, fix_m:int, unit_m:int, w:int) -> int =
  (n == 0 || start == n) ? 0 :
  (zero_m != 0) ? 1 :
  (const_t != 0 || (fix_m != 0 && unit_m == 0 && (n - start) >= 256 && w <= 16)) ? 2 : 3;

// --- selftest (op 99) ---
fn tv_selftest() -> int =
  let c1 = (tv_vec_coord(15, 10) == 10 && tv_vec_lower(3, 7) == 3 && tv_vec_upper(3, 7) == 7) ? 1 : 0 in
  let c2 = (tv_grid_min() == 220 && tv_grid_gap() == 16 && tv_grid_required(3, 220, 16) == 692 && tv_grid_span(5, 3) == 3 && tv_grid_skip(2, 2, 3) == 1) ? 1 : 0 in
  let c3 = (tv_curve_defect(0, 2, 4) == 2 && tv_curve_mid(0, 1, 2, 3) == 12 && tv_curve_quad_mid(1, 2, 3) == 8) ? 1 : 0 in
  let c4 = (tv_affine_det(2, 0, 0, 3) == 6 && tv_circle_x(3, 4) == 7 && tv_circle_y(3, 4) == 24 && tv_circle_den(3, 4) == 25) ? 1 : 0 in
  let c5 = (tv_linear_comb(2, 3, 4, 5) == 23 && tv_affine_const_le(5, 1) == 1 && tv_eq_bounds_decide(1, 0, 0, 1, 0, 0) == 1) ? 1 : 0 in
  let c6 = (tv_rp_const(0) == 65536 && tv_rp_const(1) == 4096 && tv_rp_paint_mode(0, 0, 0, 255) == 0 && tv_rp_needs_flush(256, 0, 0, 0) == 1 && tv_rp_palette_off(2) == 23560) ? 1 : 0 in
  let c7 = (tv_rg_span_x(64, 2, 5) == 197 && tv_rg_should_merge(1, 10, 10) == 1 && tv_rg_combine_u16(3, 2) == 131075) ? 1 : 0 in
  let c8 = (tv_tensor_shape_elems(4, 5) == 20 && tv_tensor_broadcast_dim(1, 8) == 8 && tv_tensor_matmul_elems(3, 4, 4, 5) == 15) ? 1 : 0 in
  let c9 = (tv_vf_budget_ok(50000, 50000) == 1 && tv_vf_budget_ok(50000, 50001) == 0 && tv_vf_dispatch_mode(512, 0, 0, 0, 1, 0, 8) == 2) ? 1 : 0 in
  (c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 == 9) ? 1 : 0;

// --- dispatch ---
fn tv_dispatch_lo(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int) -> int =
  (op == 0) ? tv_vec_coord(s1, s2) :
  (op == 1) ? tv_vec_lower(s1, s2) :
  (op == 2) ? tv_vec_upper(s1, s2) :
  (op == 3) ? tv_grid_min() :
  (op == 4) ? tv_grid_gap() :
  (op == 5) ? tv_grid_required(s1, s2, s3) :
  (op == 6) ? tv_grid_span(s1, s2) :
  (op == 7) ? tv_grid_skip(s1, s2, s3) :
  (op == 8) ? tv_curve_defect(s1, s2, s3) :
  (op == 9) ? tv_curve_mid(s1, s2, s3, s4) :
  (op == 10) ? tv_curve_chord_diff(s1, s2, s3, s4, s5, s6) :
  (op == 11) ? tv_curve_quad_mid(s1, s2, s3) :
  (op == 12) ? tv_affine_comp(s1, s2, s3, s4, s5) :
  (op == 13) ? tv_affine_det(s1, s2, s3, s4) :
  (op == 14) ? tv_circle_x(s1, s2) :
  (op == 15) ? tv_circle_y(s1, s2) : (0 - 1);

fn tv_dispatch_hi(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int) -> int =
  (op == 16) ? tv_circle_den(s1, s2) :
  (op == 17) ? tv_circle_radius(s1, s2) :
  (op == 18) ? tv_linear_comb(s1, s2, s3, s4) :
  (op == 19) ? tv_affine_const_le(s1, s2) :
  (op == 20) ? tv_eq_bounds_decide(s1, s2, s3, s4, s5, s6) :
  (op == 21) ? tv_rp_const(s1) :
  (op == 22) ? tv_rp_paint_mode(s1, s2, s3, s4) :
  (op == 23) ? tv_rp_needs_flush(s1, s2, s3, s4) :
  (op == 24) ? tv_rp_palette_off(s1) :
  (op == 25) ? tv_rg_span_x(s1, s2, s3) :
  (op == 26) ? tv_rg_should_merge(s1, s2, s3) :
  (op == 27) ? tv_rg_combine_u16(s1, s2) :
  (op == 28) ? tv_tensor_shape_elems(s1, s2) :
  (op == 29) ? tv_tensor_broadcast_dim(s1, s2) :
  (op == 30) ? tv_tensor_matmul_elems(s1, s2, s3, s4) :
  (op == 31) ? tv_vf_budget_ok(s1, s2) :
  (op == 32) ? tv_vf_dispatch_mode(s1, s2, s3, s4, s5, s6, s7) :
  (op == 99) ? tv_selftest() : (0 - 1);

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 <= 15) ? tv_dispatch_lo(s0, s1, s2, s3, s4, s5, s6) :
  tv_dispatch_hi(s0, s1, s2, s3, s4, s5, s6, s7);
