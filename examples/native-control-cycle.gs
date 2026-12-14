// Periodic control can repeat independently of the accumulated data.
fn cycle_alt_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?c:2*c));
fn cycle_alt(n:int,s:ints,c:int)->ints=iterate(cycle_alt_step,n,s,c);
fn cycle_even(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=1000 =
  ints_get(iterate(cycle_alt_step,2*n,ints(1,0),c),1,0);
fn cycle_odd(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=1000 =
  ints_get(iterate(cycle_alt_step,2*n+1,ints(1,0),c),1,0);
fn cycle_arbitrary(n:int)->int requires n>=-10 && n<=1000 =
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

// Arbitrary residues, including a polynomial count over two inputs.
fn cycle_any_three(n:int)->int requires n>=-10 && n<=1000 =
  ints_get(iterate(cycle_rot_step,n,ints(0,1,2,0)),3,0);
fn cycle_four_step(s:ints,i:int)->ints =
  ints(-ints_get(s,1,0),ints_get(s,0,0),ints_get(s,2,0)+(ints_get(s,0,0)<0?1:4));
fn cycle_any_four(n:int)->int requires n>=-10 && n<=1000 =
  ints_get(iterate(cycle_four_step,n,ints(1,0,0)),2,0);
fn cycle_six_step(s:ints,i:int)->ints =
  ints(-ints_get(s,1,0),ints_get(s,0,0)+ints_get(s,1,0),ints_get(s,2,0)+(ints_get(s,0,0)<0?1:4));
fn cycle_any_six(n:int)->int requires n>=-10 && n<=1000 =
  ints_get(iterate(cycle_six_step,n,ints(-1,0,0)),2,0);
fn cycle_dynamic_entry(n:int,x:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=1000 =
  ints_get(iterate(cycle_alt_step,n,ints(x,0),c),1,0);
fn cycle_polynomial(n:int,k:int)->int requires n>=-20 && n<=20 && k>=-20 && k<=20 =
  ints_get(iterate(cycle_rot_step,n*n+k*k,ints(0,1,2,0)),3,0);
fn cycle_signed_residue(x:int)->int =
  ints_get(iterate(cycle_rot_step,x*x,ints(0,1,2,0)),0,0);
fn cycle_full_abi(n:int,x:int,y:int,z:int)->int requires n>=-10 && n<=1000 && x>=-100 && x<=100 && y>=-100 && y<=100 && z>=-100 && z<=100 =
  ints_get(iterate(cycle_rot_step,n,ints(0,1,2,x+y+z)),3,0);
fn cycle_any_clock(n:int)->int requires n>=-10 && n<=100 =
  ints_get(iterate(cycle_clock_step,n,ints(1,0),3),1,0);

// Exact dynamic phase composition, including state-driven boundaries.
fn event_pulse(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(cycle_pulse_step,n,ints(1,0),c),1,0);
fn event_threshold(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(cycle_threshold_step,n,ints(1,0),c,1),1,0);
fn event_down_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)-(ints_get(s,0,1)<0?1:2)-(ints_get(s,1,0)<c?100:0));
fn event_down(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=10 =
  ints_get(iterate(event_down_step,n,ints(1,0),c),1,0);
fn event_stride_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?1:2)+(3*i<c?0:10));
fn event_stride(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(event_stride_step,n,ints(1,0),c),1,0);
fn event_reverse_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?1:2)+(c<3*i?10:0));
fn event_reverse(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(event_reverse_step,n,ints(1,0),c),1,0);
fn event_sparse_pulse_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?1:2)+(3*i==c?100:0));
fn event_sparse_pulse(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(event_sparse_pulse_step,n,ints(1,0),c),1,0);
fn event_virtual_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+1,ints_get(s,2,0)+(ints_get(s,0,1)<0?1:2)+(ints_get(s,1,0)<c?0:10));
fn event_virtual(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(event_virtual_step,n,ints(1,7,0),c),2,0);
fn event_dual_step(s:ints,i:int,c:int,d:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?1:2)+(i<c?0:10)+(i<d?0:20));
fn event_dual(n:int,c:int,d:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 && d>=-10 && d<=1000 =
  ints_get(iterate(event_dual_step,n,ints(1,0),c,d),1,0);
fn event_weighted_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?i*i:i)+(i<c?0:3*i));
fn event_weighted(n:int,c:int)->int requires n>=0 && n<=50 && c>=0 && c<=50 =
  ints_get(iterate(event_weighted_step,n,ints(1,0),c),1,0);

// Reuse the same arithmetic proof kernel for exact computed decisions.
fn event_guard_polynomial(x:int,y:int,z:int,w:int)->int
  requires x>=-100 && x<=100 && y>=-100 && y<=100 && z>=-100 && z<=100 && w>=-100 && w<=100 =
  x*x+y<z*w ? x+2*y+3*z+4*w : x-2*y+3*z-4*w;
fn event_guard_equality(x:int,y:int,z:int,w:int)->int
  requires x>=-100 && x<=100 && y>=-100 && y<=100 && z>=-100 && z<=100 && w>=-100 && w<=100 =
  x*y+z==w ? x+2*y+3*z+4*w : x-2*y+3*z-4*w;

// Shared value residency: source spellings need not match.
fn shared_product(x:int,y:int,m:int)->int
  requires x>=-1000 && x<=1000 && y>=-1000 && y<=1000 && m>=-10 && m<=10 =
  m==0?0:m<1?x*y+x:m<2?y*x+y:m<3?x*y-1:x*y+2;
fn shared_square(x:int,y:int,m:int)->int
  requires x>=-1000 && x<=1000 && y>=-1000 && y<=1000 && m>=-10 && m<=10 =
  m==0?0:m<1?(x+y)*(x+y)+x:m<2?x*x+2*x*y+y*y+y:m<3?x*x+y*y+2*y*x-1:(y+x)*(x+y)+2;
fn shared_factor(x:int,y:int,m:int)->int
  requires x>=-100 && x<=100 && y>=-100 && y<=100 && m>=-10 && m<=10 =
  m==0?0:m<1?x*y+x:m<2?x*x*y+y:x*y*y-1;
fn shared_wrapped(x:int,m:int)->int requires m>=-10 && m<=10 =
  x<0?0:x>=46340?0:m==0?x*x:m<1?x*x+x:m<2?x*x-1:x*x+2;
fn shared_bridge(x:int,y:int)->int
  requires x>=-100 && x<=100 && y>=-100 && y<=100 =
  x*x+y<0?x*x+y-3:x*x+y<10?2*(x*x+y)+5:x*x+y<20?3*(x*x+y)+7:4*(x*x+y)+11;
