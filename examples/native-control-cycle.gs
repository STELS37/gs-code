// Periodic control can repeat independently of the accumulated data.
fn cycle_alt_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?c:2*c));
fn cycle_alt(n:int,s:ints,c:int)->ints=iterate(cycle_alt_step,n,s,c);
fn cycle_even(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=1000 =
  ints_get(iterate(cycle_alt_step,2*n,ints(1,0),c),1,0);
fn cycle_odd(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=1000 =
  ints_get(iterate(cycle_alt_step,2*n+1,ints(1,0),c),1,0);
fn cycle_arbitrary(n:int)->int requires n>=0 && n<=1000 =
  ints_get(iterate(cycle_alt_step,n,ints(1,0),1),1,0);
fn cycle_clock_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?c*i*i:i+c));
fn cycle_clock(n:int,s:ints,c:int)->ints=iterate(cycle_clock_step,n,s,c);
fn cycle_clock_projection(n:int)->int requires n>=-10 && n<=50 =
  ints_get(iterate(cycle_clock_step,2*n+1,ints(1,0),3),1,0);
fn cycle_rot_step(s:ints,i:int)->ints =
  ints(ints_get(s,1,0),ints_get(s,2,0),ints_get(s,0,0),
    ints_get(s,3,0)+(ints_get(s,0,0)==0?1:4));
fn cycle_rot(n:int,s:ints)->ints=iterate(cycle_rot_step,n,s);
fn cycle_rot_projection(n:int)->int requires n>=-10 && n<=1000 =
  ints_get(iterate(cycle_rot_step,3*n+2,ints(0,1,2,0)),3,0);
fn cycle_nonlinear_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?c*ints_get(s,0,1)*ints_get(s,0,1):i*ints_get(s,0,1)));
fn cycle_nonlinear(n:int,s:ints,c:int)->ints=iterate(cycle_nonlinear_step,n,s,c);
fn cycle_scale_step(s:ints,i:int)->ints =
  ints(-2*ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?1:3));
fn cycle_scale(n:int,s:ints)->ints=iterate(cycle_scale_step,n,s);

// The block remains valid only until a changing condition reaches its
// certified first-change distance. The next region uses a new operator.
fn cycle_threshold_step(s:ints,i:int,c:int,k:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?k:2*k)+(ints_get(s,1,0)<c?0:100));
fn cycle_threshold(n:int,s:ints,c:int,k:int)->ints=iterate(cycle_threshold_step,n,s,c,k);
fn cycle_pulse_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?1:2)+(i==c?100:0));
fn cycle_pulse(n:int,s:ints,c:int)->ints=iterate(cycle_pulse_step,n,s,c);
fn cycle_reset_step(s:ints,i:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,0,1)<0?0:ints_get(s,1,0)*ints_get(s,1,0)+1);
fn cycle_reset(n:int,s:ints)->ints=iterate(cycle_reset_step,n,s);
