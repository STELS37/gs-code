/// Cubic deviation from the chord expressed in the Bernstein basis.
fn curve_defect(a:int,b:int,d:int)->int
  ensures result == 3*b-2*a-d
  = 3*b-2*a-d;
/// Compute midpoint coordinate of curve control values.
fn curve_mid(a:int,b:int,c:int,d:int)->int
  ensures result == a+3*b+3*c+d
  = (a+b)+2*(b+c)+(c+d);
/// Compute chord-height flatness difference for curve subdivision.
fn curve_chord_difference(a:int,b:int,c:int,d:int,t:int,u:int)->int
  ensures result == a*u*u*u+3*b*u*u*t+3*c*u*t*t+d*t*t*t-(a*u+d*t)*(u+t)*(u+t)
  = t*u*(u*curve_defect(a,b,d)+t*curve_defect(d,c,a));
/// Homogeneous quadratic half-subdivision numerator.
fn curve_quad_mid(a:int,b:int,c:int)->int
  ensures result == a+2*b+c
  = (a+b)+(b+c);
