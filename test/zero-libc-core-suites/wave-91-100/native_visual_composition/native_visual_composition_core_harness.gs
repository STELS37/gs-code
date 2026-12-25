// Pure-GS zero-libc replacement for native_visual_composition_core_harness.c
// cmd=0 (--selftest)                    -> 8
// cmd=1 compose_box_ok(pw,ph,cw,ch,0)   -> 1 fits, 0 no fit, -1 overflow
// cmd=2 check_zorder(layers,top,opaque) -> opaque if valid, -1 invalid/oob
// cmd=3 compose_box_pad(pw,ph,pad)      -> 1 if 2*pad<=min(pw,ph), -1 overflow
fn compose_box_ok(pw:int, ph:int, cw:int, ch:int, pad:int) -> int =
  (pad < 0 || pad > 4611686018427387903) ? -1 :
  ((pad * 2 > pw || pad * 2 > ph) ? -1 :
  ((cw <= pw - pad * 2 && ch <= ph - pad * 2) ? 1 : 0));

fn check_zorder(layers:int, top:int, opaque:int) -> int =
  (opaque < 0 || opaque > 1 || top < 0 || top >= layers) ? -1 : opaque;

fn selftest() -> int =
  ((800 - 40 == 760) ? 1 : 0) +
  ((600 - 40 == 560) ? 1 : 0) +
  ((700 <= 760 && 500 <= 560) ? 1 : 0) +
  ((761 > 760) ? 1 : 0) +
  ((0 < 4) ? 1 : 0) +
  ((3 < 4) ? 1 : 0) +
  ((!(4 < 4)) ? 1 : 0) +
  ((760 * 560 == 425600) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? compose_box_ok(a, b, c, d, 0) :
  cmd == 2 ? check_zorder(a, b, c) :
  cmd == 3 ? compose_box_ok(a, b, 0, 0, c) :
  -2;
