// Pure-GS zero-libc contract gate for scripts/gs-selfhost-compile.sh
// Structural invariant: loc=369, bytes=12931, exits=12, forbidden=0
fn gsc_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 369) ? 101 :
  (bytes != 12931) ? 102 :
  (exits != 12) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn gsc_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 29) + exits + 59) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? gsc_check(a, b, c, d) :
  (op == 1) ? gsc_score(a, b) : 201;
