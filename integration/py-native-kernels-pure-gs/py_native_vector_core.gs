// Pure-GS Zero-Libc Core: native_vector
// Replaces computation kernel of src/generated/native_vector.py & src/native_vector.py
// semantic_hash: 23414da3efbf729bc7fe49948fb3b70e6d0f482f60c8dfff153556c361f09e36
// Input ABI: <4q> LE64 stdin: (op, sign_mask, a0, a1) where a_i >= 0, bit i of sign_mask negates p_i
// Output ABI: <q> LE64 stdout (fail-closed sentinel -9000000000000001 on bad op or precondition)
//   op=0: vector_coord(p0=value, p1=limit), requires limit >= 0
//   op=1: vector_lower(p0=a, p1=b)
//   op=2: vector_upper(p0=a, p1=b)

fn unz(m:int, d:int, v:int) -> int =
  ((m / d) - (((m / d) / 2) * 2)) == 1 ? (0 - v) : v;

fn vector_coord(value:int, limit:int) -> int =
  limit < 0 ? -9000000000000001 :
  (value < 0 ? 0 : (value > limit ? limit : value));

fn vector_lower(a:int, b:int) -> int =
  a <= b ? a : b;

fn vector_upper(a:int, b:int) -> int =
  a >= b ? a : b;

fn main(op:int, m:int, a0:int, a1:int) -> int =
  op == 0 ? vector_coord(unz(m, 1, a0), unz(m, 2, a1)) :
  (op == 1 ? vector_lower(unz(m, 1, a0), unz(m, 2, a1)) :
  (op == 2 ? vector_upper(unz(m, 1, a0), unz(m, 2, a1)) : -9000000000000001));
