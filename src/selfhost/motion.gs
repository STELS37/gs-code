/// Fixed-phase motion. The host clock selects a phase; the kernel computes
/// exact polynomial weights and a rational affine combination.
fn motion_linear(t:int) -> int
  requires t >= 0 && t <= 1024
  ensures result >= 0 && result <= 1073741824
  = t * 1048576;

/// Evaluate smoothstep interpolation curve for parameter t.
fn motion_smooth(t:int) -> int
  requires t >= 0 && t <= 1024
  ensures result == 3072*t*t - 2*t*t*t
  = t*t*(3072-2*t);

/// Linearly interpolate between values a and b by weight w.
fn motion_mix(a:int,b:int,w:int) -> int
  requires w >= 0 && w <= 1073741824
  ensures result == a*(1073741824-w)+b*w
  = a*1073741824+(b-a)*w;
