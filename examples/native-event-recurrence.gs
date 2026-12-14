// A constant guard drift proves the exact first threshold crossing.
fn saturate_step(a:int,i:int,c:int)->int=a<c?a+1:a;
fn saturated(n:int,c:int)->int requires n>=-10 && n<=1000000 && c>=-10 && c<=1000000 =
  iterate(saturate_step,n,0,c);
fn down_step(a:int,i:int,c:int)->int=a<c?a:a-1;
fn down_count(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-1000 && c<=10 =
  iterate(down_step,n,0,c);
fn stride_step(a:int,i:int,c:int,k:int)->int=a<c?a+k:a;
fn stride(n:int,s:int,c:int,k:int)->int=iterate(stride_step,n,s,c,k);

// Exact clock intervals include one-step equality events.
fn timed_step(a:int,i:int)->int=i<10?a+i*i:i==20?a+7:i<30?a+2*i:a+3;
fn timed(n:int)->int requires n>=-10 && n<=1000=iterate(timed_step,n,0);
fn timed_full(n:int)->int=iterate(timed_step,n,0);
fn dynamic_step(a:int,i:int,c:int)->int=i<c?a+2*i:a+i;
fn dynamic_time(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  iterate(dynamic_step,n,0,c);

// A vector state crosses the threshold once; the second coordinate
// keeps accumulating throughout both phases.
fn charge_step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)<c?ints_get(s,0,0)+1:ints_get(s,0,0),
       ints_get(s,1,0)+ints_get(s,0,0));
fn charge(n:int,s:ints,c:int)->ints=iterate(charge_step,n,s,c);
fn charged_sum(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=1000 =
  ints_get(iterate(charge_step,n,ints(0,0),c),1,0);
fn pulse_step(a:int,i:int,c:int)->int=a==c?a+1:a;
fn pulse(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=10 =
  iterate(pulse_step,n,0,c);

// Exact orbit recurrence, non-closing siblings and temporary shapes.
fn toggle_step(a:int,i:int)->int=a==0?1:0;
fn toggle(n:int)->int=iterate(toggle_step,n,0);
fn mixed_step(a:int,i:int)->int=a<10?a+1:a*a+1;
fn mixed(n:int,s:int)->int=iterate(mixed_step,n,s);
fn stable_step(a:int,i:int)->int=a<10?a:a*a+1;
fn stable(n:int,s:int)->int=iterate(stable_step,n,s);
fn delayed_step(s:ints,i:int)->ints=i<3?s:ints(ints_get(s,0,0)+i);
fn delayed(n:int,s:ints)->ints=iterate(delayed_step,n,s);
fn compound_step(a:int,i:int,c:int)->int=(i<10 && a<c) || i==20?a+1:a+2;
fn compound(n:int,s:int,c:int)->int=iterate(compound_step,n,s,c);
fn nested_guard_step(a:int,i:int,c:int)->int=(i<5?i:i+2)<c?a+1:a+3;
fn nested_guard(n:int,s:int,c:int)->int=iterate(nested_guard_step,n,s,c);
fn down_fixed(n:int)->int requires n>=-10 && n<=1000=iterate(down_step,n,0,-10);
fn depart_step(a:int,i:int,c:int)->int=a<c?a-1:a+1;
fn depart(n:int,c:int)->int requires n>=-10 && n<=1000 && c>=-10 && c<=10=iterate(depart_step,n,0,c);
