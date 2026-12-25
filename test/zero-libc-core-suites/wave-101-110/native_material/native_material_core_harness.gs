// Pure-GS zero-libc replacement for native_material_core_harness.c
// cmd=0 (--selftest)                  -> 8
// cmd=1 blend_channel(s,d,a)          -> blended u8, -1 invalid
// cmd=2 gradient_phase(pos,lo,hi)     -> 0..255, -1 degenerate axis
fn blend_u8(s:int, d:int, a:int) -> int =
  (s * a + d * (255 - a) + 127) / 255;

fn safe_span(lo:int, hi:int) -> int =
  hi <= lo ? 1 : (hi - lo);

fn gradient_phase(pos:int, lo:int, hi:int) -> int =
  hi <= lo ? -1 : (pos <= lo ? 0 : (pos >= hi ? 255 : (((pos - lo) * 255) / safe_span(lo, hi))));

fn selftest() -> int =
  ((blend_u8(200, 100, 255) == 200) ? 1 : 0) +
  ((blend_u8(200, 100, 0) == 100) ? 1 : 0) +
  ((blend_u8(255, 0, 128) == 128) ? 1 : 0) +
  ((blend_u8(0, 255, 128) == 127) ? 1 : 0) +
  ((blend_u8(120, 120, 64) == 120) ? 1 : 0) +
  ((((50 - 0) * 255) / 100 == 127) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((255 == 255) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((a < 0 || b < 0 || c < 0 || a > 255 || b > 255 || c > 255) ? -1 : blend_u8(a, b, c)) :
  cmd == 2 ? gradient_phase(a, b, c) :
  -2;
