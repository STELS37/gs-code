// A step updates all coordinates from the same previous immutable state.
fn motion_step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)+ints_get(s,1,0),ints_get(s,1,0)+c);
fn motion(n:int,c:int)->ints = iterate(motion_step,n,ints(0,0),c);
fn motion_from(n:int,s:ints,c:int)->ints = iterate(motion_step,n,s,c);
fn position(n:int)->int requires n>=0 && n<=10000 =
  ints_get(iterate(motion_step,n,ints(0,0),3),0,0);
fn velocity(n:int)->int requires n>=0 && n<=10000 ensures result==3*n =
  ints_get(iterate(motion_step,n,ints(0,0),3),1,0);
fn integral_position(n:int)->int requires n>=0 && n<=10000 ensures result==n*(n-1) =
  ints_get(iterate(motion_step,n,ints(0,0),2),0,0);
fn fib_step(s:ints,i:int)->ints = ints(ints_get(s,1,1),ints_get(s,0,0)+ints_get(s,1,1));
fn fibonacci(n:int)->ints = iterate(fib_step,n,ints(0,1));
fn rotation_step(s:ints,i:int)->ints = ints(ints_get(s,1,0),ints_get(s,2,0),ints_get(s,0,0));
fn rotation(n:int)->ints = iterate(rotation_step,n,ints(7,13,29));
fn clock_step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)+ints_get(s,1,0),ints_get(s,1,0)+c*i);
fn clock_state(n:int,c:int)->ints = iterate(clock_step,n,ints(0,0),c);
fn clock_position(n:int)->int requires n>=0 && n<=1000 =
  ints_get(iterate(clock_step,n,ints(0,0),1),0,0);
fn geometric_step(a:int,i:int,c:int)->int = c*a+1;
fn geometric(n:int,c:int)->int = iterate(geometric_step,n,0,c);
