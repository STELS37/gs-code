// Exact mathematical functions with hardware-compatible ABI domains.
fn cross(x:int,y:int)->int
  requires x>=0 && x<=1023 && y>=0 && y<=1023
  = (x+y)*(x+y)-(x-y)*(x-y);
fn sensor(x:int)->int requires x>=0 && x<=4095 = x*5+17;
fn mix(x:int,y:int,z:int)->int
  requires x>=-1000 && x<=1000 && y>=-1000 && y<=1000 && z>=-1000 && z<=1000
  = x*y+x*z;
fn cancel(x:int,y:int)->int = x*y+y-x*y;
fn square(x:int,y:int)->int
  requires x>=0 && x<=255 && y>=0 && y<=255
  = x*x+2*x*y+y*y;
fn scaled(x:int)->int requires x>=0 && x<=1048575 = x*4096+4095;
fn wrapped_intermediate(x:int)->int requires x>=0 && x<=100
  = (x*18446744073709551616+x)-x*18446744073709551616;
fn identity(x:int)->int = x;
fn signed_delta(x:int,y:int)->int
  requires x>=-32768 && x<=32767 && y>=-32768 && y<=32767
  = x-y;
fn six(a:int,b:int,c:int,d:int,e:int,f:int)->int
  requires a>=-100 && a<=100 && b>=-100 && b<=100 && c>=-100 && c<=100
  requires d>=-100 && d<=100 && e>=-100 && e<=100 && f>=-100 && f<=100
  = (a+b)*(c+d)+(e+f)*9;
