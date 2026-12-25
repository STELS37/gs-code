// Pure-GS Zero-Libc Core: native_motion
// Replaces computation kernel of src/generated/native_motion.py & src/native_motion.py
// semantic_hash: 263c5ce7c617435c0eb2f86d24bdf0971640c9b1ce27374fcbc0cc33767dad56
// Input ABI: <5q> LE64 stdin: (op, sign_mask, a0, a1, a2) where a_i >= 0, bit i of sign_mask negates p_i
// Output ABI: <q> LE64 stdout (fail-closed sentinel -9000000000000001 on bad op or precondition)
//   op=0: motion_linear(p0=t), requires 0 <= t <= 1024
//   op=1: motion_smooth(p0=t), requires 0 <= t <= 1024
//   op=2: motion_mix(p0=a, p1=b, p2=w), requires 0 <= w <= 1073741824

fn unz(m:int, d:int, v:int) -> int =
  ((m / d) - (((m / d) / 2) * 2)) == 1 ? (0 - v) : v;

fn motion_linear(t:int) -> int =
  (t < 0 || t > 1024) ? -9000000000000001 : (t * 1048576);

fn motion_smooth(t:int) -> int =
  (t < 0 || t > 1024) ? -9000000000000001 : ((t * t) * (3072 - (2 * t)));

fn motion_mix(a:int, b:int, w:int) -> int =
  (w < 0 || w > 1073741824) ? -9000000000000001 : ((a * 1073741824) + ((b - a) * w));

fn main(op:int, m:int, a0:int, a1:int, a2:int) -> int =
  op == 0 ? motion_linear(unz(m, 1, a0)) :
  (op == 1 ? motion_smooth(unz(m, 1, a0)) :
  (op == 2 ? motion_mix(unz(m, 1, a0), unz(m, 2, a1), unz(m, 4, a2)) : -9000000000000001));
