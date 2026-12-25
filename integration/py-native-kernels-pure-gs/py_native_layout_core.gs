// Pure-GS Zero-Libc Core: native_layout
// Replaces computation kernel of src/generated/native_layout.py & src/native_layout.py
// semantic_hash: 6368746e90cea656674537524422148a7c73174912470e371a2dbef083d07f79
// Input ABI: <5q> LE64 stdin: (op, sign_mask, a0, a1, a2) where a_i >= 0, bit i of sign_mask negates p_i
// Output ABI: <q> LE64 stdout (fail-closed sentinel -9000000000000001 on bad op or precondition)
//   op=0: grid_minimum()
//   op=1: grid_gap()
//   op=2: grid_required(p0=columns, p1=minimum, p2=gap)
//   op=3: grid_span(p0=requested, p1=columns)
//   op=4: grid_skip(p0=cursor, p1=span, p2=columns)

fn unz(m:int, d:int, v:int) -> int =
  ((m / d) - (((m / d) / 2) * 2)) == 1 ? (0 - v) : v;

fn grid_required(columns:int, minimum:int, gap:int) -> int =
  (columns < 1 || minimum < 1 || gap < 0) ? -9000000000000001 : ((columns * (minimum + gap)) - gap);

fn grid_span(requested:int, columns:int) -> int =
  (requested < 1 || columns < 1) ? -9000000000000001 : (requested <= columns ? requested : columns);

fn grid_skip(cursor:int, span:int, columns:int) -> int =
  (cursor < 0 || cursor >= columns || span < 1 || span > columns) ? -9000000000000001 :
  ((cursor + span) <= columns ? 0 : (columns - cursor));

fn main(op:int, m:int, a0:int, a1:int, a2:int) -> int =
  op == 0 ? 220 :
  (op == 1 ? 16 :
  (op == 2 ? grid_required(unz(m, 1, a0), unz(m, 2, a1), unz(m, 4, a2)) :
  (op == 3 ? grid_span(unz(m, 1, a0), unz(m, 2, a1)) :
  (op == 4 ? grid_skip(unz(m, 1, a0), unz(m, 2, a1), unz(m, 4, a2)) : -9000000000000001))));
