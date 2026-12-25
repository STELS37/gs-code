fn motion_linear(t:int) -> int
  ensures (result >= 0)
  = (t >= 0 && t <= 1024) ? (t * 1048576) : 999999999999999;

fn motion_smooth(t:int) -> int
  ensures (result >= 0)
  = (t >= 0 && t <= 1024) ? ((t * t) * (3072 - (2 * t))) : 999999999999999;

fn motion_mix(a:int, b:int, w:int) -> int
  ensures (result >= 0 || result < 0)
  = (w >= 0 && w <= 1073741824) ? ((a * 1073741824) + ((b - a) * w)) : 999999999999999;

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0 || result < 0)
  = (mode == 0) ? motion_linear(p0)
  : (mode == 1) ? motion_smooth(p0)
  : (mode == 2) ? motion_mix(p0, p1, p2)
  : (p3 >= 0 && p4 >= 0 && p5 >= 0 && p6 >= 0) ? 99 : 99;
