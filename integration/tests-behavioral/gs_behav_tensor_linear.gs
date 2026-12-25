fn abs_i(x:int) -> int = (x < 0) ? (0 - x) : x;

fn dot4(a0:int, a1:int, a2:int, a3:int, b0:int, b1:int, b2:int, b3:int) -> int =
  a0 * b0 + a1 * b1 + a2 * b2 + a3 * b3;

fn dot2(a0:int, a1:int, b0:int, b1:int) -> int =
  a0 * b0 + a1 * b1;

fn l1_3(a0:int, a1:int, a2:int) -> int =
  abs_i(a0) + abs_i(a1) + abs_i(a2);

fn det2(a0:int, a1:int, a2:int, a3:int) -> int =
  a0 * a3 - a1 * a2;

fn det3(m0:int, m1:int, m2:int, m3:int, m4:int, m5:int, m6:int, m7:int, m8:int) -> int =
  m0 * (m4 * m8 - m5 * m7) - m1 * (m3 * m8 - m5 * m6) + m2 * (m3 * m7 - m4 * m6);

fn mm2_eq(a0:int, a1:int, a2:int, a3:int, b0:int, b1:int, b2:int, b3:int,
          c0:int, c1:int, c2:int, c3:int) -> int =
  ((a0 * b0 + a1 * b2) == c0) ?
    (((a0 * b1 + a1 * b3) == c1) ?
      (((a2 * b0 + a3 * b2) == c2) ?
        (((a2 * b1 + a3 * b3) == c3) ? 1 : 0) : 0) : 0) : 0;

fn broadcast_dim(a:int, b:int) -> int =
  (a == b) ? a : ((a == 1) ? b : ((b == 1) ? a : (0 - 1)));

fn checked_stride_ok(r:int, c:int) -> int =
  (r <= 0) ? 0 : ((c <= 0) ? 0 : ((r > 10000) ? 0 : ((c > 10000) ? 0 : 1)));

fn relu_i64(x:int) -> int = (x > 0) ? x : 0;

fn clamp_i64(x:int, lo:int, hi:int) -> int =
  (x < lo) ? lo : ((x > hi) ? hi : x);

fn main() -> int =
  ((dot4(1, 2, 3, 4, 5, 6, 7, 8) == 70) ? 1 : 0) +
  ((dot2(1, 0, 0, 1) == 0) ? 1 : 0) +
  ((dot4(1, 2, 3, 4, 1, 2, 3, 4) == 30) ? 1 : 0) +
  ((l1_3(0 - 3, 4, 0 - 5) == 12) ? 1 : 0) +
  ((l1_3(0, 0, 0) == 0) ? 1 : 0) +
  ((dot4(1, 2, 3, 4, 1, 2, 3, 4) == 30) ? 1 : 0) +
  mm2_eq(2, 3, 4, 5, 1, 0, 0, 1, 2, 3, 4, 5) +
  mm2_eq(1, 0, 0, 1, 2, 3, 4, 5, 2, 3, 4, 5) +
  ((det2(1, 0, 0, 1) == 1) ? 1 : 0) +
  ((det2(2, 3, 4, 5) == (0 - 2)) ? 1 : 0) +
  ((det2(2, 4, 1, 2) == 0) ? 1 : 0) +
  ((det3(6, 1, 1, 4, 0 - 2, 5, 2, 8, 7) == (0 - 306)) ? 1 : 0) +
  ((broadcast_dim(4, 4) == 4) ? 1 : 0) +
  ((broadcast_dim(1, 8) == 8) ? 1 : 0) +
  ((broadcast_dim(8, 1) == 8) ? 1 : 0) +
  ((broadcast_dim(3, 5) == (0 - 1)) ? 1 : 0) +
  (((checked_stride_ok(16, 32) == 1) ? 1 : 0) * ((16 * 32 == 512) ? 1 : 0)) +
  ((checked_stride_ok(0 - 1, 32) == 0) ? 1 : 0) +
  ((checked_stride_ok(20000, 20000) == 0) ? 1 : 0) +
  ((relu_i64(0 - 42) == 0) ? 1 : 0) +
  ((relu_i64(42) == 42) ? 1 : 0) +
  ((clamp_i64(150, 0, 100) == 100) ? 1 : 0) +
  ((clamp_i64(0 - 5, 0, 100) == 0) ? 1 : 0);
