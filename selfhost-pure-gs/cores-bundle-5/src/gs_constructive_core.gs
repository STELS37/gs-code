fn nc_g(g:ints,i:int) -> int = ints_get(g,i,0);
fn nc_min(a:int,b:int) -> int = a<=b?a:b;
fn nc_max(a:int,b:int) -> int = a>=b?a:b;

fn nc_clamp_baseline(body:int,has_lo:int,lo:int,has_hi:int,hi:int) -> int =
  let p=has_hi!=0?nc_min(body,hi):body in
  has_lo!=0?(body<lo?lo:p):p;

fn nc_interval_mode(has_exact:int,lower_n:int,upper_n:int,s_lower_n:int,s_upper_n:int,pw_only:int) -> int =
  has_exact!=0?1:
  (s_lower_n>0?(upper_n==0?(s_upper_n==0?2:0):0):0)!=0?2:
  (s_upper_n>0?(lower_n==0?(s_lower_n==0?3:0):0):0)!=0?3:
  (s_lower_n>0?(upper_n>0?(s_upper_n==0?4:0):0):0)!=0?4:
  (s_upper_n>0?(lower_n>0?(s_lower_n==0?5:0):0):0)!=0?5:
  (pw_only!=0?(s_lower_n>0?1:s_upper_n>0?1:0):0)!=0?6:
  (lower_n==0?(upper_n==0?0:7):7);

fn nc_scaled_lower_witness(body:int,coeff:int,expr:int,has_lo:int,lo:int,has_hi:int,hi:int) -> int =
  let ok_s=coeff*body>=expr?1:0 in
  let ok_l=has_lo!=0?(body>=lo?1:0):1 in
  let ok_h=has_hi!=0?(body<=hi?1:0):1 in
  let fb0=nc_max(0,expr) in
  let fb=has_lo!=0?nc_max(fb0,lo):fb0 in
  (ok_s!=0?(ok_l!=0?(ok_h!=0?1:0):0):0)!=0?body:fb;

fn nc_scaled_upper_witness(body:int,coeff:int,expr:int,has_lo:int,lo:int,has_hi:int,hi:int) -> int =
  let ok_s=coeff*body<=expr?1:0 in
  let ok_l=has_lo!=0?(body>=lo?1:0):1 in
  let ok_h=has_hi!=0?(body<=hi?1:0):1 in
  let fb0=nc_min(0,expr) in
  let fb=has_hi!=0?nc_min(fb0,hi):fb0 in
  (ok_s!=0?(ok_l!=0?(ok_h!=0?1:0):0):0)!=0?body:fb;

fn nc_extremal_upper_witness(body:int,coeff:int,expr:int,u_min:int,has_lo:int,lo:int) -> int =
  let ok_s=coeff*body>=expr?1:0 in
  let ok_u=body<=u_min?1:0 in
  let ok_l=has_lo!=0?(body>=lo?1:0):1 in
  (ok_s!=0?(ok_u!=0?(ok_l!=0?1:0):0):0)!=0?body:u_min;

fn nc_extremal_lower_witness(body:int,coeff:int,expr:int,l_max:int,has_hi:int,hi:int) -> int =
  let ok_s=coeff*body<=expr?1:0 in
  let ok_l=body>=l_max?1:0 in
  let ok_h=has_hi!=0?(body<=hi?1:0):1 in
  (ok_s!=0?(ok_l!=0?(ok_h!=0?1:0):0):0)!=0?body:l_max;

fn nc_opp(op:int) -> int =
  op==0?1:op==1?0:op==2?5:op==3?4:op==4?3:op==5?2:0-1;

fn nc_swap(op:int) -> int =
  op==0?0:op==1?1:op==2?4:op==3?5:op==4?2:op==5?3:0-1;

fn nc_cmp_flip(op:int,neg:int,swp:int) -> int =
  op<0?0-1:op>5?0-1:
  let o1=neg!=0?nc_opp(op):op in
  swp!=0?nc_swap(o1):o1;

fn nc_has_lo(op:int) -> int = (op==0?1:op==4?1:op==5?1:0);
fn nc_lo_val(op:int,c:int) -> int = op==4?c+1:c;
fn nc_has_hi(op:int) -> int = (op==0?1:op==2?1:op==3?1:0);
fn nc_hi_val(op:int,c:int) -> int = op==2?c-1:c;

fn nc_intervals_disjoint(op1:int,c1:int,op2:int,c2:int) -> int =
  op1<0?0:op1>5?0:op2<0?0:op2>5?0:
  let d1=(nc_has_hi(op1)!=0?(nc_has_lo(op2)!=0?(nc_hi_val(op1,c1)<nc_lo_val(op2,c2)?1:0):0):0) in
  let d2=(nc_has_hi(op2)!=0?(nc_has_lo(op1)!=0?(nc_hi_val(op2,c2)<nc_lo_val(op1,c1)?1:0):0):0) in
  let d3=(op1==0?(op2==1?(c1==c2?1:0):0):0) in
  let d4=(op1==1?(op2==0?(c1==c2?1:0):0):0) in
  d1!=0?1:d2!=0?1:d3!=0?1:d4!=0?1:0;

fn gs_constructive_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=nc_g(g,0) in
  op==0?nc_clamp_baseline(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4),nc_g(g,5)):
  op==1?nc_interval_mode(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4),nc_g(g,5),nc_g(g,6)):
  op==2?nc_scaled_lower_witness(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4),nc_g(g,5),nc_g(g,6),nc_g(g,7)):
  op==3?nc_scaled_upper_witness(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4),nc_g(g,5),nc_g(g,6),nc_g(g,7)):
  op==4?nc_extremal_upper_witness(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4),nc_g(g,5),nc_g(g,6)):
  op==5?nc_extremal_lower_witness(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4),nc_g(g,5),nc_g(g,6)):
  op==6?nc_cmp_flip(nc_g(g,1),nc_g(g,2),nc_g(g,3)):
  op==7?nc_intervals_disjoint(nc_g(g,1),nc_g(g,2),nc_g(g,3),nc_g(g,4)):
  0-2;
