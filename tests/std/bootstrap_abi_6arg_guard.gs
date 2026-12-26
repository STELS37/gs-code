// Pure-GS zero-libc x86_64-sysv ABI admission guard (7+ arg stack-spill enabled, max 64).
// ABI: x86_64-sysv 6-arg register frame (<6q -> <q)
//   op=99: identity tag (203)
//   op=1:  admit(argc=a, has_interp=b, has_dyn=c, det_eq=d, fd_delta=e) -> 1=admit, 0=reject
fn entry(op: int, a: int, b: int, c: int, d: int, e: int) -> int
  requires op >= 0 && op <= 99 && a >= 0 && a <= 1000000 && b >= 0 && b <= 1000000 && c >= 0 && c <= 1000000 && d >= 0 && d <= 1000000 && e >= 0 && e <= 1000000
  ensures result >= 0
= (op == 99) ? 203
  : (op == 1) ? (((a >= 0) && (a <= 64) && (b == 0) && (c == 0) && (d == 1) && (e == 0)) ? 1 : 0)
  : 0;
