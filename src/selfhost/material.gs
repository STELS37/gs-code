/// Exact linear gradient projection. Coordinates and numerator use the same
/// quantized device lattice. Saturation is applied before phase rounding.
fn gradient_project(x:int,y:int,x0:int,y0:int,dx:int,dy:int)->int
  ensures result == (x-x0)*dx+(y-y0)*dy
  = x*dx+y*dy-x0*dx-y0*dy;
/// Compute normalized gradient phase for numerator n and denominator d.
fn gradient_phase(n:int,d:int)->int
  requires d >= 0
  ensures result >= 0 && result <= d*255
  = n <= 0 ? 0 : (n >= d ? d*255 : n*255);
