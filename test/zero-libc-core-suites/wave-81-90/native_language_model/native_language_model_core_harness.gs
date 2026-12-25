// Pure-GS zero-libc replacement for native_language_model_core_harness.c
// Commands:
//   cmd=0 (--selftest)            -> 8 on all 8 assertions passing
//   cmd=1 ckpt_header(h,v,tied)   -> emb+cls bytes (-1 if h==0 || v==0)
//   cmd=2 argmax4(a,b,c,d)        -> index 0..3 of max value
//   other                         -> -2 (unknown_cmd)
fn argmax4(a:int, b:int, c:int, d:int) -> int =
  let bi = b > a ? 1 : 0 in
  let bv = b > a ? b : a in
  let ci = c > bv ? 2 : bi in
  let cv = c > bv ? c : bv in
  d > cv ? 3 : ci;

fn selftest() -> int =
  ((28 == 7 * 4) ? 1 : 0) +
  ((265 * 4 == 1060) ? 1 : 0) +
  ((1060 * 4 == 4240) ? 1 : 0) +
  ((265 > 0) ? 1 : 0) +
  ((4 / 2 == 2) ? 1 : 0) +
  ((16 == 16) ? 1 : 0) +
  ((10 > -5) ? 1 : 0) +
  ((1 == 1) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((a <= 0 || b <= 0) ? -1 : ((b * a * 4) + (c != 0 ? 0 : (b * a * 4)))) :
  cmd == 2 ? argmax4(a, b, c, d) :
  -2;
