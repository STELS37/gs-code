// Nonlinear transitions that admit a finite invariant polynomial basis.
fn energy_step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)+c,ints_get(s,1,0)+ints_get(s,0,0)*ints_get(s,0,0));
fn energy(n:int,s:ints,c:int)->ints = iterate(energy_step,n,s,c);
fn accumulated(n:int)->int requires n>=0 && n<=1000 =
  ints_get(iterate(energy_step,n,ints(0,0),1),1,0);
fn integral_step(s:ints,i:int)->ints =
  ints(ints_get(s,0,0)+1,ints_get(s,1,0)+6*ints_get(s,0,0)*ints_get(s,0,0));
fn accumulated6(n:int)->int requires n>=0 && n<=1000
  ensures result==n*(n-1)*(2*n-1) =
  ints_get(iterate(integral_step,n,ints(0,0)),1,0);
fn mixed_step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)+c,ints_get(s,1,0)+ints_get(s,0,0)*ints_get(s,0,0)+i*ints_get(s,0,0));
fn mixed(n:int,s:ints,c:int)->ints = iterate(mixed_step,n,s,c);
fn mixed_result(n:int)->int requires n>=0 && n<=1000 =
  ints_get(iterate(mixed_step,n,ints(0,0),1),1,0);
fn cascade_step(s:ints,i:int)->ints =
  ints(ints_get(s,0,0)+1,
       ints_get(s,1,0)+ints_get(s,0,0)*ints_get(s,0,0),
       ints_get(s,2,0)+ints_get(s,0,0)*ints_get(s,1,0));
fn cascade(n:int,s:ints)->ints = iterate(cascade_step,n,s);
fn cascade_result(n:int)->int requires n>=0 && n<=50 =
  ints_get(iterate(cascade_step,n,ints(0,0,0)),2,0);
fn involution_step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,0),c*ints_get(s,0,0)*ints_get(s,0,0)-ints_get(s,1,0));
fn involution(n:int,s:ints,c:int)->ints = iterate(involution_step,n,s,c);
fn reset_step(s:ints,i:int,c:int)->ints =
  ints(0,c*ints_get(s,0,0)*ints_get(s,0,0));
fn reset(n:int,s:ints,c:int)->ints = iterate(reset_step,n,s,c);
fn growth_step(s:ints,i:int)->ints =
  ints(2*ints_get(s,0,0),ints_get(s,1,0)+ints_get(s,0,0)*ints_get(s,0,0));
fn growth(n:int,s:ints)->ints = iterate(growth_step,n,s);
fn infinite_step(a:int,i:int)->int=a*a+1;
fn infinite(n:int)->int=iterate(infinite_step,n,1);
