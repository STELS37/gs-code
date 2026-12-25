// Pure-GS Zero-Libc Core: native_affine
// Replaces computation kernel of src/generated/native_affine.py & src/native_affine.py
// semantic_hash: 028169fed0b5ae25d5bfe5b9f9fb3183fb10657daeccc7cf64505fb444d63054
// Input ABI: <7q> LE64 stdin: (op, sign_mask, a0, a1, a2, a3, a4) where a_i >= 0, bit i of sign_mask negates p_i
// Output ABI: <q> LE64 stdout (fail-closed sentinel -9000000000000001 on bad op)
//   op=0: affine_component(a, b, x, y, t)
//   op=1: affine_det(a, b, c, d)
//   op=2: circle_x(n, s)
//   op=3: circle_y(n, s)
//   op=4: circle_den(n, s)
//   op=5: circle_radius(n, s)

fn unz(m:int, d:int, v:int) -> int =
  ((m / d) - (((m / d) / 2) * 2)) == 1 ? (0 - v) : v;

fn affine_component(a:int, b:int, x:int, y:int, t:int) -> int =
  ((a * x) + (b * y)) + (1048576 * t);

fn affine_det(a:int, b:int, c:int, d:int) -> int =
  (a * d) - (b * c);

fn circle_x(n:int, s:int) -> int =
  (s - n) * (s + n);

fn circle_y(n:int, s:int) -> int =
  (n * s) + (n * s);

fn circle_den(n:int, s:int) -> int =
  (s * s) + (n * n);

fn circle_radius(n:int, s:int) -> int =
  (circle_x(n, s) * circle_x(n, s)) + (circle_y(n, s) * circle_y(n, s));

fn main(op:int, m:int, a0:int, a1:int, a2:int, a3:int, a4:int) -> int =
  op == 0 ? affine_component(unz(m, 1, a0), unz(m, 2, a1), unz(m, 4, a2), unz(m, 8, a3), unz(m, 16, a4)) :
  (op == 1 ? affine_det(unz(m, 1, a0), unz(m, 2, a1), unz(m, 4, a2), unz(m, 8, a3)) :
  (op == 2 ? circle_x(unz(m, 1, a0), unz(m, 2, a1)) :
  (op == 3 ? circle_y(unz(m, 1, a0), unz(m, 2, a1)) :
  (op == 4 ? circle_den(unz(m, 1, a0), unz(m, 2, a1)) :
  (op == 5 ? circle_radius(unz(m, 1, a0), unz(m, 2, a1)) : -9000000000000001)))));
