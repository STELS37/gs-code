// Pure-GS zero-libc contract gate for scripts/test-cap-bpf-apps.sh
// Structural invariant: loc=173, bytes=6276, exits=6, forbidden=0
fn tcb_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 173) ? 101 :
  (bytes != 6276) ? 102 :
  (exits != 6) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn tcb_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 37) + exits + 67) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tcb_check(a, b, c, d) :
  (op == 1) ? tcb_score(a, b) : 201;
