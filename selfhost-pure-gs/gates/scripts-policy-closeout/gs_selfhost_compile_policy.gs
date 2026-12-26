// Pure-GS zero-libc policy core for scripts/gs-selfhost-compile.sh
// Structural invariant: loc=369, bytes=12931, exits=10, forbidden=2
fn sp_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 369) ? 101 :
  (bytes != 12931) ? 102 :
  (exits != 10) ? 103 :
  (forbidden != 2) ? 104 : 0;

fn sp_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 23) + exits + 41) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sp_check(a, b, c, d) :
  (op == 1) ? sp_score(a, b) : 201;
