// Exact coupled vector transitions; no new source syntax.
fn coupled(a:ints,v:int,i:int,k:int)->ints =
  ints(k*ints_get(a,0,9)+v,ints_get(a,0,7)+k*ints_get(a,1,8)+i);
fn packed(x:ints,s:ints,k:int)->ints=fold(coupled,x,s,k);
fn drift(a:ints,v:int,i:int)->ints =
  ints(ints_get(a,0,0)+ints_get(a,1,0)+2,ints_get(a,1,0)+3);
fn accumulated(x:ints,s:ints)->ints=fold(drift,x,s);
fn variable(a:ints,v:int,i:int,k:int)->ints =
  ints((v+k)*ints_get(a,0,9)+ints_get(a,1,7)+i,ints_get(a,0,7)+(i+1)*ints_get(a,1,8)-v);
fn transform(x:ints,s:ints,k:int)->ints=fold(variable,x,s,k);
fn reset(a:ints,v:int,i:int)->ints=ints(v+i,-v);
fn last(x:ints,s:ints)->ints=fold(reset,x,s);
