// Pure-GS geometry/pixel/alpha/bounds kernel extracted from:
//   /srv/projects/gs-code/src/native-raster.mjs (77,043 B, 1,540 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Zero division/modulo/bitwise ops for stack101-s3-unblock/gen4 compatibility.

fn nr_min(a: int, b: int) -> int = a <= b ? a : b;
fn nr_max(a: int, b: int) -> int = a >= b ? a : b;

fn nr_step_q(n: int, d: int, k: int, q: int) -> int =
  n >= d * k ? q + k : q;

fn nr_step_r(n: int, d: int, k: int) -> int =
  n >= d * k ? n - d * k : n;

// Exact integer division n / d for n >= 0, d > 0, quotient < 2^12 (4096)
fn nr_div_u12(n: int, d: int) -> int =
  let r11 = nr_step_r(n, d, 2048), q11 = nr_step_q(n, d, 2048, 0),
      r10 = nr_step_r(r11, d, 1024), q10 = nr_step_q(r11, d, 1024, q11),
      r9 = nr_step_r(r10, d, 512), q9 = nr_step_q(r10, d, 512, q10),
      r8 = nr_step_r(r9, d, 256), q8 = nr_step_q(r9, d, 256, q9),
      r7 = nr_step_r(r8, d, 128), q7 = nr_step_q(r8, d, 128, q8),
      r6 = nr_step_r(r7, d, 64), q6 = nr_step_q(r7, d, 64, q7),
      r5 = nr_step_r(r6, d, 32), q5 = nr_step_q(r6, d, 32, q6),
      r4 = nr_step_r(r5, d, 16), q4 = nr_step_q(r5, d, 16, q5),
      r3 = nr_step_r(r4, d, 8), q3 = nr_step_q(r4, d, 8, q4),
      r2 = nr_step_r(r3, d, 4), q2 = nr_step_q(r3, d, 4, q3),
      r1 = nr_step_r(r2, d, 2), q1 = nr_step_q(r2, d, 2, q2) in
  nr_step_q(r1, d, 1, q1);

fn nr_div_round_255(n: int) -> int =
  nr_div_u12(n + 127, 255);

fn nr_floor_div_pos(n: int, d: int) -> int =
  n >= 0 ? nr_div_u12(n, d) : 0 - nr_div_u12(0 - n + d - 1, d);

fn nr_ceil_div_pos(n: int, d: int) -> int =
  n >= 0 ? nr_div_u12(n + d - 1, d) : 0 - nr_div_u12(0 - n, d);

fn nr_paint_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? nr_div_round_255(a2) :
  sub == 1 ? nr_div_round_255(a2 * a3) :
  sub == 2 ? nr_div_round_255(a2 * a3) :
  sub == 3 ? nr_div_round_255(a2 * a4 + a3 * (255 - a4)) : -1;

fn nr_bounds_op(sub: int, x0: int, y0: int, x1: int, y1: int, w: int, h: int) -> int =
  let l = nr_max(0, nr_floor_div_pos(x0, 256)),
      t = nr_max(0, nr_floor_div_pos(y0, 256)),
      r = nr_min(w, nr_floor_div_pos(x1, 256) + 1),
      b = nr_min(h, nr_floor_div_pos(y1, 256) + 1) in
  sub == 0 ? (l < r && t < b ? 1 : 0) :
  sub == 1 ? l :
  sub == 2 ? t :
  sub == 3 ? r :
  sub == 4 ? b : -1;

fn nr_sample_start(x: int) -> int =
  nr_ceil_div_pos(x - 64, 128);

fn nr_paint_class(a: int) -> int =
  a == 0 ? 0 :
  a == 255 ? 1 : 2;

fn nr_geom_gate(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 == 1 && a3 < a5 && a4 < a6 ? 1 : 0) :
  sub == 1 ? (a2 < a4 && a3 < a5 ? 1 : 0) :
  sub == 2 ? (a2 >= 6 ? 1 : 0) : -1;

fn nr_val_gate(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? (a2 >= a3 ? 1 : 0) :
  sub == 1 ? (a2 >= 0 && a2 <= 255 ? 1 : 0) :
  sub == 2 ? (a2 >= 0 ? 1 : 0) : -1;

fn native_raster_kernel(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? nr_paint_op(a1, a2, a3, a4) :
  op == 2 ? nr_bounds_op(a1, a2, a3, a4, a5, a6, a7) :
  op == 3 ? nr_sample_start(a2) :
  op == 4 ? nr_paint_class(a2) :
  op == 5 ? nr_geom_gate(a1, a2, a3, a4, a5, a6) :
  op == 6 ? nr_val_gate(a1, a2, a3) :
  -2;
