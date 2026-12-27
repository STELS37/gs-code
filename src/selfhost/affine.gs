/// Affine maps over exact integers. Matrix scale is 1024; point scale
/// is 1024; output scale is 1048576.
fn affine_component(a:int,b:int,x:int,y:int,t:int)->int
  ensures result == a*x+b*y+1048576*t
  = a*x+b*y+1048576*t;
/// Compute 2x2 determinant (a*d - b*c) for affine transform.
fn affine_det(a:int,b:int,c:int,d:int)->int
  ensures result == a*d-b*c
  = a*d-b*c;
/// Rational first-quadrant unit circle parameterization, t=n/s.
fn circle_x(n:int,s:int)->int
  ensures result == s*s-n*n
  = (s-n)*(s+n);
/// Compute integer y coordinate for discrete circle step.
fn circle_y(n:int,s:int)->int
  ensures result == 2*n*s
  = n*s+n*s;
/// Compute denominator term for discrete circle rasterization.
fn circle_den(n:int,s:int)->int
  ensures result == s*s+n*n
  = s*s+n*n;
/// Compute integer radius metric for circle parameters.
fn circle_radius(n:int,s:int)->int
  ensures result == (s*s+n*n)*(s*s+n*n)
  = circle_x(n,s)*circle_x(n,s)+circle_y(n,s)*circle_y(n,s);
