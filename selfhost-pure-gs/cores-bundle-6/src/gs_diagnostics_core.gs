fn nd_g(g:ints,i:int) -> int = ints_get(g,i,0);
fn nd_min(a:int,b:int) -> int = a<=b?a:b;
fn nd_max(a:int,b:int) -> int = a>=b?a:b;

fn nd_div5_step(n:int,m:int,q:int) -> int = n>=m?q:0;
fn nd_rem5_step(n:int,m:int) -> int = n>=m?n-m:n;

fn nd_div5_floor(n:int) -> int =
  n<=0?0:
  let r0=nd_rem5_step(n,5120) in let q0=nd_div5_step(n,5120,1024) in
  let r1=nd_rem5_step(r0,2560) in let q1=q0+nd_div5_step(r0,2560,512) in
  let r2=nd_rem5_step(r1,1280) in let q2=q1+nd_div5_step(r1,1280,256) in
  let r3=nd_rem5_step(r2,640) in let q3=q2+nd_div5_step(r2,640,128) in
  let r4=nd_rem5_step(r3,320) in let q4=q3+nd_div5_step(r3,320,64) in
  let r5=nd_rem5_step(r4,160) in let q5=q4+nd_div5_step(r4,160,32) in
  let r6=nd_rem5_step(r5,80) in let q6=q5+nd_div5_step(r5,80,16) in
  let r7=nd_rem5_step(r6,40) in let q7=q6+nd_div5_step(r6,40,8) in
  let r8=nd_rem5_step(r7,20) in let q8=q7+nd_div5_step(r7,20,4) in
  let r9=nd_rem5_step(r8,10) in let q9=q8+nd_div5_step(r8,10,2) in
  q9+nd_div5_step(r9,5,1);

fn nd_clamp_offset(off:int,len:int) -> int =
  len<0?0-1:
  nd_max(0,nd_min(off,len));

fn nd_column(clamped:int,line_start:int) -> int =
  clamped<0?0-1:line_start<0?0-1:clamped<line_start?0-1:
  clamped-line_start+1;

fn nd_dist_threshold(tlen:int) -> int =
  tlen<0?0-1:
  nd_max(3,nd_div5_floor(tlen*3));

fn nd_suggestion_score(dist:int,prefix:int,bonus:int) -> int =
  dist+(prefix!=0?0-1:0)-bonus;

fn nd_suggestion_admit(dist:int,tlen:int,bonus:int) -> int =
  tlen<0?0-1:dist<0?0-1:
  dist<=nd_dist_threshold(tlen)?1:
  bonus>=2?1:0;

fn nd_cmp_sugg(sa:int,da:int,sb:int,db:int) -> int =
  sa<sb?0-1:sa>sb?1:
  da<db?0-1:da>db?1:0;

fn nd_kind_bonus(kind:int,tmatch:int) -> int =
  let tb=tmatch!=0?1:0 in
  kind==0?3:
  kind==1?1+tb:
  kind==2?1+tb:
  kind==3?tb:0;

fn nd_lev_cell(up:int,left:int,diag:int,eq_ch:int) -> int =
  let cost=eq_ch!=0?0:1 in
  nd_min(nd_min(up+1,left+1),diag+cost);

fn gs_diagnostics_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=nd_g(g,0) in
  op==0?nd_clamp_offset(nd_g(g,1),nd_g(g,2)):
  op==1?nd_column(nd_g(g,1),nd_g(g,2)):
  op==2?nd_dist_threshold(nd_g(g,1)):
  op==3?nd_suggestion_score(nd_g(g,1),nd_g(g,2),nd_g(g,3)):
  op==4?nd_suggestion_admit(nd_g(g,1),nd_g(g,2),nd_g(g,3)):
  op==5?nd_cmp_sugg(nd_g(g,1),nd_g(g,2),nd_g(g,3),nd_g(g,4)):
  op==6?nd_kind_bonus(nd_g(g,1),nd_g(g,2)):
  op==7?nd_lev_cell(nd_g(g,1),nd_g(g,2),nd_g(g,3),nd_g(g,4)):
  0-2;
