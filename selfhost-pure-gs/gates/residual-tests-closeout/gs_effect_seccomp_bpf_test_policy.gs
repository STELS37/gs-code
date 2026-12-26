// Pure-GS zero-libc contract gate for scripts/test-effect-seccomp-bpf.sh
// Structural invariant: loc=146, bytes=5495, exits=1, forbidden=0
fn sc_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 146) ? 101 :
  (bytes != 5495) ? 102 :
  (exits != 1) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn sc_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 17) + exits + 37) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sc_check(a, b, c, d) :
  (op == 1) ? sc_score(a, b) : 201;
