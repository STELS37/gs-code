// Canonical typed record frontend for the selected linear owner grammar.
// s[0..]: status, job depth, code count, function ordinal, new labels.
// jobs [7900,10970); label -> row index [1200,7200); tp_mark [7300,7812); typed record ops at 11008.
fn tf_g(s:ints,i:int) -> int = ints_get(s,i,0);
fn tf_n(g:ints,id:int,k:int) -> int = id<1 || id>tf_g(g,1) ? 0 : tf_g(g,9+26*(id-1)+k);
fn tf_f(g:ints,id:int,k:int) -> int = id<1 || id>tf_g(g,2) ? 0 : tf_g(g,9+26*tf_g(g,1)+44*(id-1)+k);
fn tf_qt(g:ints,f:int,p:int) -> int = tf_f(g,f,24+p);
fn tf_pr_s(a:int,i:int,g:ints,f:int) -> int = tf_qt(g,f,i)==3 ? a+1 : a;
fn tf_pr(g:ints,f:int,j:int) -> int = j+iterate(tf_pr_s,j,0,g,f);
fn tf_np(g:ints,id:int) -> int = tf_pr(g,id,tf_f(g,id,2));
fn tf_loc(g:ints,f:int,j:int) -> int = tf_f(g,f,j+4);
fn tf_farg(g:ints,f:int,name:int) -> int =
 let a=tf_f(g,f,2) in name==tf_loc(g,f,0) && a>=1 ? 0 : name==tf_loc(g,f,1) && a>=2 ? 1 : name==tf_loc(g,f,2) && a>=3 ? 2 : name==tf_loc(g,f,3) && a>=4 ? 3 : name==tf_loc(g,f,4) && a>=5 ? 4 : name==tf_loc(g,f,5) && a>=6 ? 5 : name==tf_loc(g,f,6) && a>=7 ? 6 : name==tf_loc(g,f,7) && a>=8 ? 7 : name==tf_loc(g,f,8) && a>=9 ? 8 : name==tf_loc(g,f,9) && a>=10 ? 9 : name==tf_loc(g,f,10) && a>=11 ? 10 : name==tf_loc(g,f,11) && a>=12 ? 11 : name==tf_loc(g,f,12) && a>=13 ? 12 : name==tf_loc(g,f,13) && a>=14 ? 13 : name==tf_loc(g,f,14) && a>=15 ? 14 : name==tf_loc(g,f,15) && a>=16 ? 15 : name==tf_loc(g,f,16) && a>=17 ? 16 : name==tf_loc(g,f,17) && a>=18 ? 17 : name==tf_loc(g,f,18) && a>=19 ? 18 : name==tf_loc(g,f,19) && a>=20 ? 19 : -1;
fn tf_slot(g:ints,f:int,name:int) -> int =
 let j=tf_farg(g,f,name) in j<0 ? -1 : tf_pr(g,f,j);
fn tf_region(g:ints,f:int,id:int) -> int =
 let j=tf_farg(g,f,tf_n(g,id,2)) in j<0 || tf_n(g,id,0)!=1 || tf_n(g,id,1)!=3 ||
 tf_qt(g,f,j)!=3 ? -1 : tf_pr(g,f,j);
fn tf_find(old:int,i:int,g:ints,name:int) -> int =
  tf_f(g,i+1,0)==name ? (old==0 ? i+1 : -1) : old;
fn tf_row(i:int) -> int = 11008+5*i;
fn tf_pc(s:ints) -> int = 1038336+5*(tf_g(s,1)-1);
fn tf_label(i:int) -> int = 1011008+i;
fn tf_label_now(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = id<1 || id>29000 ? ints_set(s,0,0) : ints_set(s,tf_label(id),tf_g(s,2));
fn tf_tok(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let i=tf_g(s,2),p=tf_row(i),f=tf_g(s,3) in
   i<0 || i>=200000 || f<1 || f>512 ? ints_set(s,0,0) :
   ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,p,op),p+1,a),p+2,b),p+3,c),p+4,f-1),2,i+1);
fn tf_job(s:ints,k:int,a:int,b:int,c:int,d:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let z=tf_g(s,1),p=1038336+5*z in z<0 || z>=2048 ? ints_set(s,0,0) :
   ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,p,k),p+1,a),p+2,b),p+3,c),p+4,d),1,z+1);
fn tf_node(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = id<1 ? ints_set(s,0,0) : tf_job(s,1,id,0,0,0);
fn tf_put(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_job(s,2,op,a,b,c);
fn tf_tag(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_job(s,3,id,0,0,0);
fn tf_zero(s:ints,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ints_set(s,i,0);
fn tf_bool(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let l=tf_g(s,4)+1,z=l+1,
       e=ints_set(s,4,z),q=tf_tag(e,z),
       v=op==19 ? tf_put(q,65,0,0,0) : op==20 ? tf_node(q,b) : tf_node(q,c),
       w=tf_put(tf_tag(v,l),5,0,0,z),
       y=op==19 ? tf_node(w,b) : op==20 ? tf_put(w,65,1,0,0) : tf_node(w,b)
   in tf_node(tf_put(y,4,0,0,l),a);
fn tf_ref(g:ints,id:int) -> bool = tf_n(g,id,0)==1 && tf_n(g,id,1)==3;
fn tf_var(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let f=tf_g(s,3),t=tf_n(g,id,1),i=tf_slot(g,f,tf_n(g,id,2)) in
   i<0 ? ints_set(s,0,0) : t==3 ? s : tf_tok(s,32,i,0,0);
fn tf_lit(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let v=tf_n(g,id,3),t=tf_n(g,id,1) in
   t==2 ? tf_tok(s,65,v,0,0) : t==1 ? tf_tok(s,66,v,tf_n(g,id,6),0) : ints_set(s,0,0);
fn tf_mach(op:int,t:int) -> int =
   op==9 ? 124 : op==10 ? 125 : op==11 ? 126 :
   op==13 ? (t==2 ? 70 : 81) : op==14 ? (t==2 ? 71 : 82) : op==15 ? 83 :
   op==16 ? 87 : op==17 ? 85 : op==18 ? 89 : op==22 ? 130 : op>=32 && op<=34 ? op+95 : 0;
fn tf_safe_addr(s:ints,k:int,r:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(s,32,k,0,0),66,4,0,0),126,0,0,0),32,r+1,0,0),124,0,0,0),167,0,0,0);
fn tf_get_tail(s:ints,g:ints,l:int,r:int,z:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let k=tf_np(g,tf_g(s,3)),trap=320+tf_g(s,3),
     a=tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(s,33,k,0,0),32,k,0,0),32,r,0,0),84,0,0,0),4,0,0,l),
     b=tf_safe_addr(a,k,r),
     c=tf_tok(tf_tok(tf_tok(b,40,0,trap,0),172,0,0,0),5,0,0,z)
   in tf_label_now(c,l);
fn tf_store_tail(s:ints,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let k=tf_np(g,tf_g(s,3)),v=k+1,l=tf_g(s,4)+1,trap=320+tf_g(s,3),o=ints_set(s,4,l),
       f=tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(o,33,v,0,0),33,k,0,0),32,k,0,0),32,0,0,0),84,0,0,0),4,0,0,l),32,v,0,0),66,-2147483648,-1,0),83,0,0,0),32,v,0,0),66,2147483647,0,0),85,0,0,0),114,0,0,0),13,0,0,trap),
       a=tf_safe_addr(f,k,0),
       b=tf_tok(tf_tok(tf_tok(a,32,v,0,0),167,0,0,0),54,0,trap,0)
   in tf_label_now(b,l);
fn tf_call_arg(s:ints,i:int,g:ints,node:int,n:int,callee:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,id=tf_n(g,node,6+j),f=tf_g(s,3),p=tf_region(g,f,id),ty=tf_qt(g,callee,j) in
   ty!=tf_n(g,id,1) ? ints_set(s,0,0) : ty!=3 ? tf_node(s,id) :
   p>=0 ? tf_put(tf_put(s,32,p+1,0,0),32,p,0,0) :
   ty==3 && j==0 && tf_f(g,tf_g(s,3),3)==3 ? tf_put(tf_put(s,32,1,0,0),32,0,0,0) : ints_set(s,0,0);
fn tf_apply(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let f=iterate(tf_find,tf_g(g,2),0,g,tf_n(g,id,4)),r=tf_f(g,f,3),n=tf_n(g,id,5),
       np=tf_np(g,f),a=tf_n(g,id,6),seed=tf_qt(g,f,0)==3 && tf_f(g,tf_g(s,3),3)==3 && tf_region(g,tf_g(s,3),a)<0 in
   f<1 || f>=tf_g(s,3) || r!=tf_n(g,id,1) || n!=tf_f(g,f,2) || n<1 || n>20 ||
   np<1 || np>24 || r==3 && !seed && tf_region(g,tf_g(s,3),a)!=0 ? ints_set(s,0,0) :
   let z=r==3 ? tf_put(s,26,0,0,0) : s,call=tf_put(z,303,np,320+tf_g(s,3),f),
       after=seed ? tf_node(call,a) : call
   in iterate(tf_call_arg,n,after,g,id,n,f);
fn tf_count_gate(s:ints,k:int,t:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_tok(tf_tok(tf_tok(s,32,k,0,0),66,262144,0,0),86,0,0,0),13,0,0,t);
fn tf_spill_capture(s:ints,i:int,g:ints,node:int,n:int,k:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,ty=tf_n(g,tf_n(g,node,8+j),1) in
   ty==3 ? s : tf_tok(s,33,k+2+j,0,0);
fn tf_load_capture(s:ints,i:int,g:ints,node:int,k:int,f:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let id=tf_n(g,node,8+i),ty=tf_n(g,id,1),p=tf_region(g,f,id),owned=tf_n(g,node,1)==3 in
   ty==3 ? (p<0 || owned && p<2 ? ints_set(s,0,0) : tf_tok(tf_tok(s,32,p,0,0),32,p+1,0,0)) :
     tf_tok(s,32,k+2+i,0,0);
fn tf_stage_capture(s:ints,i:int,g:ints,node:int,n:int,step:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,id=tf_n(g,node,8+j),ty=tf_n(g,id,1) in
   ty!=tf_qt(g,step,j+2) ? ints_set(s,0,0) : ty==3 ? s : tf_node(s,id);
fn tf_iter_tail(s:ints,g:ints,f:int,node:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let fnm=tf_g(s,3),count=tf_n(g,node,5)-2,np=tf_np(g,f),owned=tf_f(g,f,3)==3,
       k=tf_np(g,fnm)+2,q=k+1,acc=k+14,l=tf_g(s,4)+1,z=l+1,trap=320+fnm,a=ints_set(s,4,z),
   spill=iterate(tf_spill_capture,count,a,g,node,count,k),
   seed=owned ? spill : tf_tok(spill,33,acc,0,0),
   b=tf_count_gate(tf_tok(seed,33,k,0,0),k,trap),
   c=tf_label_now(tf_tok(tf_tok(b,66,0,0,0),33,q,0,0),l),
   d=tf_tok(tf_tok(tf_tok(tf_tok(c,32,q,0,0),32,k,0,0),89,0,0,0),13,0,0,z),
   state=owned ? tf_tok(tf_tok(d,32,0,0,0),32,1,0,0) : tf_tok(d,32,acc,0,0),
   e=iterate(tf_load_capture,count,tf_tok(state,32,q,0,0),g,node,k,fnm),
   v=tf_tok(e,303,np,trap,f),w=owned ? tf_tok(v,26,0,0,0) : tf_tok(v,33,acc,0,0),
   h=tf_label_now(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(w,32,q,0,0),66,1,0,0),124,0,0,0),33,q,0,0),12,0,0,l),z)
 in owned ? h : tf_tok(h,32,acc,0,0);
fn ri_clr(s:ints,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ints_set(s,530+i,0);
fn ri_mark_arg(s:ints,j:int,g:ints,u:int,hi:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let c=tf_n(g,u,6+j) in c>=1 && c<hi ? ints_set(s,530+c,1) : s;
fn ri_mark(s:ints,i:int,g:ints,hi:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let u=i+1,op=tf_n(g,u,0),ar=tf_n(g,u,5) in
   op==1 || op==2 || op==42 || ar<1 || ar>20 ? s :
   iterate(ri_mark_arg,ar,s,g,u,hi);
fn ri_emit_one(s:ints,k:int,root:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_put(tf_put(tf_node(tf_put(tf_put(s,54,0,trap,0),167,0,0,0),root),167,0,0,0),66,4*k,0,0);
fn ri_pick(s:ints,i:int,id:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let u=id-1-i,rem=tf_g(s,529) in
   rem<=0 || u<1 || tf_g(s,530+u)!=0 ? s :
   ri_emit_one(ints_set(s,529,rem-1),rem-1,u,trap);
fn ri_fin(b:ints,m:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(b)
 = tf_g(b,529)!=0 ? ints_set(b,0,0) :
   tf_put(tf_put(tf_put(tf_put(b,13,0,0,trap),83,0,0,0),66,4*m,0,0),304,0,0,0);
fn ri_ints(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let m=tf_n(g,id,3),trap=320+tf_g(s,3) in
   m<1 || m>256 || id<2 || id>512 ? s :
   ri_fin(iterate(ri_pick,id-1,iterate(ri_mark,id-1,iterate(ri_clr,id,ints_set(s,529,m)),g,id),id,trap),m,trap);
fn tf_expr(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),ty=tf_n(g,id,1),a=tf_n(g,id,6),b=tf_n(g,id,7),c=tf_n(g,id,8),n=tf_n(g,id,5) in
   op==1 ? tf_var(s,g,id) : op==2 ? tf_lit(s,g,id) :
   op==3 ? tf_apply(s,g,id) : op==5 || op==19 || op==20 ? tf_bool(s,op,a,b,c) :
   op==4 ?
     let f=iterate(tf_find,tf_g(g,2),0,g,tf_n(g,id,4)) in
     f<1 || f>=tf_g(s,3) || tf_f(g,f,3)!=ty || tf_qt(g,f,0)!=ty || tf_qt(g,f,1)!=1 || tf_n(g,b,1)!=ty ||
     tf_n(g,a,1)!=1 || n<2 || n>20 || tf_f(g,f,2)!=n || tf_np(g,f)>24 ? ints_set(s,0,0) :
     tf_node(tf_node(iterate(tf_stage_capture,n-2,tf_job(s,6,f,id,0,0),g,id,n-2,f),b),a) :
   op==6 ? let r=tf_region(g,tf_g(s,3),a) in r>=0 ? tf_tok(s,32,r,0,0) : tf_n(g,a,1)!=3 || tf_f(g,tf_g(s,3),3)!=3 ? ints_set(s,0,0) : tf_node(tf_put(s,32,0,0,0),a) :
   op==7 && tf_n(g,c,1)==1 ?
      let r=tf_region(g,tf_g(s,3),a),l=tf_g(s,4)+1,z=l+1 in
      r>=0 ? tf_node(tf_job(tf_node(tf_tag(ints_set(s,4,z),z),c),4,l,r,z,0),b) :
      tf_n(g,a,1)!=3 || tf_f(g,tf_g(s,3),3)!=3 ? ints_set(s,0,0) :
      tf_node(tf_node(tf_job(tf_node(tf_tag(ints_set(s,4,z),z),c),4,l,0,z,0),b),a) :
   op==8 && ty==3 ? tf_node(tf_node(tf_node(tf_job(s,5,0,0,0,0),a),c),b) :
   op==12 && n==1 ? tf_node(tf_put(tf_tok(s,66,0,0,0),125,0,0,0),a) :
   op==21 && n==1 ? tf_node(tf_put(s,69,0,0,0),a) :
   op==42 && ty==3 && tf_g(g,4)==-1 ? ri_ints(s,g,id) :
   let k=tf_mach(op,tf_n(g,a,1)) in k==0 || n!=2 ? ints_set(s,0,0) :
     tf_node(tf_node(tf_put(s,k,0,0,0),b),a);
fn tf_dispatch(s:ints,g:ints,p:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let k=tf_g(s,p),a=tf_g(s,p+1),b=tf_g(s,p+2),c=tf_g(s,p+3),d=tf_g(s,p+4) in
   k==1 ? tf_expr(s,g,a) : k==2 ? tf_tok(s,a,b,c,d) : k==3 ? tf_label_now(s,a) :
   k==4 ? tf_get_tail(s,g,a,b,c) : k==5 ? tf_store_tail(s,g) : k==6 ? tf_iter_tail(s,g,a,b) : ints_set(s,0,0);
fn tf_tick(s:ints,i:int,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=tf_pc(s),z=tf_g(s,1) in
   tf_g(s,0)!=1 || z==0 ? s : tf_dispatch(ints_set(s,1,z-1),g,p);
fn tf_extent_eq(s:ints,slot:int,exact:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_tok(tf_tok(tf_tok(s,32,slot,0,0),66,exact,0,0),85,0,0,0),13,0,0,trap);
fn tf_reg_sz(g:ints,r:int) -> int =
  r==0 ? tf_g(g,5) : r==1 ? tf_g(g,6) : r==2 ? tf_g(g,7) :
  r>=3 && r<=7 && tf_g(g,4)<-3 ? tf_g(g,9+26*tf_g(g,1)+44*tf_g(g,2)+r-3) : 0;
fn tf_reg_off(g:ints,r:int) -> int = 4*((r>0?tf_reg_sz(g,0):0)+(r>1?tf_reg_sz(g,1):0)+(r>2?tf_reg_sz(g,2):0)+(r>3?tf_reg_sz(g,3):0)+(r>4?tf_reg_sz(g,4):0)+(r>5?tf_reg_sz(g,5):0)+(r>6?tf_reg_sz(g,6):0));
fn tf_gate_loan(s:ints,i:int,g:ints,f:int) -> ints
ensures ints_len(result)==ints_len(s)
= let region=tf_pr(g,f,i)-i,t=320+f in
  tf_qt(g,f,i)!=3 ? s : region<0 || region>7 ? ints_set(s,0,0) :
  let p=region+region,n=tf_reg_sz(g,region),at=tf_reg_off(g,region) in
  n<1 ? ints_set(s,0,0) : tf_extent_eq(tf_extent_eq(s,p,n,t),p+1,at,t);
fn tf_gate(s:ints,f:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let owner=tf_g(g,5),a=tf_g(g,6),b=tf_g(g,7),c=tf_reg_sz(g,3),d=tf_reg_sz(g,4),e=tf_reg_sz(g,5),f2=tf_reg_sz(g,6),g2=tf_reg_sz(g,7),extent=tf_g(g,8),t=320+f in
  owner<1 || owner>2097152 || a<0 || a>2097152 || b<0 || b>524288 || c<0 || c>524288 || d<0 || d>524288 || e<0 || e>524288 || f2<0 || f2>524288 || g2<0 || g2>524288 || extent!=4*(owner+a+b+c+d+e+f2+g2) ? ints_set(s,0,0) :
  tf_tok(tf_tok(tf_tok(tf_tok(iterate(tf_gate_loan,tf_f(g,f,2),s,g,f),304,0,0,0),66,extent,0,0),85,0,0,0),13,0,0,t);
// Public record vectors group region descriptors before scalar parameters.
// Normalize them into the internal logical order once, at the root entry.
fn tf_public_save(s:ints,i:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_tok(s,32,i,0,0),33,np+i,0,0);
fn tf_public_param(s:ints,i:int,g:ints,f:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=tf_pr(g,f,i),r=p-i,total=np-tf_f(g,f,2) in
   r<0 || r>2147483647 || total<0 || total>2147483647 ? ints_set(s,0,0) :
   let incoming=tf_qt(g,f,i)==3 ? r+r : (total+total)+i-r,
       a=tf_tok(tf_tok(s,32,np+incoming,0,0),33,p,0,0) in
   tf_qt(g,f,i)==3 ? tf_tok(tf_tok(a,32,np+incoming+1,0,0),33,p+1,0,0) : a;
fn tf_public_normalize(s:ints,g:ints,f:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = iterate(tf_public_param,tf_f(g,f,2),iterate(tf_public_save,np,s,np),g,f,np);
fn tf_done(s:ints,own:bool,f:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_g(s,0)!=1 || tf_g(s,1)!=0 ? ints_set(s,0,0) :
   let a=own ? tf_tok(s,65,1,0,0) : s in tf_tok(tf_label_now(tf_tok(a,305,0,0,0),320+f),306,0,0,0);
// Optional proof-bound pure-scalar DAG lowering. Supports pure scalar ops,
// short-circuit bool ops, and calls to earlier scalar helpers. Mark backward
// in a 512-node window [lo,root], assign compact frame slots in s[16..527],
// and emit each marked node once. Falls back cleanly to tf_tick when ineligible.
fn tp_clr(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,530+i,0);
fn tp_mark_arg(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let x=tf_n(g,id,6+j) in
  tf_g(s,5)!=1 || x<lo || x>=id || tf_n(g,x,1)==3 ? ints_set(s,5,0) : ints_set(s,530+(x-lo),1);
fn tp_mark(s:ints,i:int,g:ints,n:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=n-i,lo=tf_g(s,6),off=id-lo,k=tf_n(g,id,0),a=tf_n(g,id,6),b=tf_n(g,id,7),c=tf_n(g,id,8),arity=tf_n(g,id,5) in
  tf_g(s,5)!=1 || tf_g(s,530+off)!=1 ? s :
  tf_n(g,id,1)==3 ? ints_set(s,5,0) :
  k==3 ?
    let f=iterate(tf_find,tf_g(g,2),0,g,tf_n(g,id,4)) in
    f<1 || f>=tf_g(s,3) || tf_f(g,f,3)==3 || tf_f(g,f,3)!=tf_n(g,id,1) || arity!=tf_f(g,f,2) || arity<1 || arity>20 || tf_np(g,f)<1 || tf_np(g,f)>24 ?
      ints_set(s,5,0) : iterate(tp_mark_arg,arity,s,g,id,lo) :
  !(k==1 || k==2 || k==5 || k>=9 && k<=22 || k>=32 && k<=34) ||
  arity>=1 && (a<lo || a>=id) || arity>=2 && (b<lo || b>=id) || arity>=3 && (c<lo || c>=id) ?
    ints_set(s,5,0) :
  let x=arity>=1 ? ints_set(s,530+(a-lo),1) : s,y=arity>=2 ? ints_set(x,530+(b-lo),1) : x
  in arity>=3 ? ints_set(y,530+(c-lo),1) : y;
fn tp_assign(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= let c=tf_g(s,7) in tf_g(s,530+i)!=1 ? s : ints_set(ints_set(s,16+i,c),7,c+1);
fn tp_cond(s:ints,a:int,b:int,c:int) -> ints
ensures ints_len(result)==ints_len(s)
= let l=tf_g(s,4)+1,z=l+1,d=ints_set(s,4,z),
      x=tf_tok(tf_tok(tf_tok(tf_tok(d,32,a,0,0),4,0,0,l),32,b,0,0),5,0,0,z)
  in tf_label_now(tf_tok(tf_label_now(x,l),32,c,0,0),z);
fn tp_bool(s:ints,op:int,a:int,b:int) -> ints
ensures ints_len(result)==ints_len(s)
= let l=tf_g(s,4)+1,z=l+1,d=ints_set(s,4,z),
      x=tf_tok(tf_tok(d,32,a,0,0),4,0,0,l),
      y=op==19 ? tf_tok(x,32,b,0,0) : tf_tok(x,65,1,0,0),
      w=tf_label_now(tf_tok(y,5,0,0,z),l),
      u=op==19 ? tf_tok(w,65,0,0,0) : tf_tok(w,32,b,0,0)
  in tf_label_now(u,z);
fn tp_push_arg(s:ints,j:int,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=tf_g(s,6),x=tf_n(g,id,6+j) in
  tf_tok(s,32,np+tf_g(s,16+(x-lo)),0,0);
fn tp_op(s:ints,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=tf_g(s,6),k=tf_n(g,id,0),
      a=np+tf_g(s,16+(tf_n(g,id,6)-lo)),
      b=np+tf_g(s,16+(tf_n(g,id,7)-lo)),
      c=np+tf_g(s,16+(tf_n(g,id,8)-lo)) in
  k==2 ? tf_lit(s,g,id) : k==1 ? tf_var(s,g,id) : k==5 ? tp_cond(s,a,b,c) :
  k==19 || k==20 ? tp_bool(s,k,a,b) :
  k==21 ? tf_tok(tf_tok(s,32,a,0,0),69,0,0,0) :
  k==12 ? tf_tok(tf_tok(tf_tok(s,66,0,0,0),32,a,0,0),125,0,0,0) :
  k==3 ?
    let callee=iterate(tf_find,tf_g(g,2),0,g,tf_n(g,id,4)),arity=tf_n(g,id,5),
        pushed=iterate(tp_push_arg,arity,s,g,id,np) in
    tf_tok(pushed,303,tf_np(g,callee),320+tf_g(s,3),callee) :
  let op=tf_mach(k,tf_n(g,tf_n(g,id,6),1)) in op==0 ? ints_set(s,0,0) :
  tf_tok(tf_tok(tf_tok(s,32,a,0,0),32,b,0,0),op,0,0,0);
fn tp_row(s:ints,i:int,g:ints,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+i,np=tf_np(g,tf_g(s,3)) in
  tf_g(s,0)!=1 || tf_g(s,530+i)!=1 ? s :
  tf_tok(tp_op(s,g,id,np),33,np+tf_g(s,16+i),0,0);
fn tp_root(s:ints,g:ints,root:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=tf_g(s,6),span=root-lo+1 in
  tf_tok(iterate(tp_row,span,s,g,lo),32,np+tf_g(s,16+(root-lo)),0,0);
fn tp_assign_if(s:ints,span:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_g(s,5)==1 ? iterate(tp_assign,span,s) : s;
fn tf_body(s:ints,g:ints,f:int,root:int,np:int,pub:bool,own:bool,forced:bool) -> ints
ensures ints_len(result)==ints_len(s)
= let ok=tf_g(s,5)==1,cnt=tf_g(s,7),dag=forced || (!own && ok && np+cnt<=1024) in
  forced && !ok ? ints_set(s,0,0) :
  dag ? tf_done(tp_root(pub ? tf_public_normalize(tf_gate(tf_tok(s,pub ? 307 : 302,np,cnt,0),f,g),g,f,np) : tf_tok(s,pub ? 307 : 302,np,cnt,0),g,root,np),own,f) :
  tf_done(iterate(tf_tick,131072,tf_node(pub ? tf_public_normalize(tf_gate(tf_tok(s,pub ? 307 : 302,np,20,0),f,g),g,f,np) : tf_tok(s,pub ? 307 : 302,np,20,0),root),g),own,f);
fn tf_prep(s:ints,g:ints,f:int,root:int,np:int,pub:bool,own:bool,forced:bool) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=root>512 ? root-511 : 1,span=root-lo+1 in
  tf_body(tp_assign_if(iterate(tp_mark,span,ints_set(ints_set(ints_set(ints_set(iterate(tp_clr,span,s),5,1),6,lo),7,0),530+(root-lo),1),g,root),span),g,f,root,np,pub,own,forced);
fn tf_function(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let f=i+1,root=tf_f(g,f,1),np=tf_np(g,f),pub=f==tf_g(g,3),own=tf_f(g,f,3)==3,
      forced=f==tf_g(g,4) in
  tf_g(s,0)!=1 ? s :
  root<1 || np<1 || np>24 || forced && (np!=1 || own || root>512) ? ints_set(tf_label_now(ints_set(s,3,f),f),0,0) :
  tf_prep(tf_label_now(ints_set(s,3,f),f),g,f,root,np,pub,own,forced);
fn tf_fix(s:ints,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=tf_row(i),op=tf_g(s,p),b=tf_g(s,p+2),c=tf_g(s,p+3),
       a=op==0 || op==40 || op==54 || op==303,
       d=op==4 || op==5 || op==12 || op==13 || op==303,
       x=a ? tf_g(s,tf_label(b)) : b,y=d ? tf_g(s,tf_label(c)) : c
   in ints_set(ints_set(s,p+2,x),p+3,y);
fn tf_finish(s:ints,entry:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let count=tf_g(s,2),start=tf_g(s,tf_label(entry)) in
   tf_g(s,0)!=1 || count<1 || start<0 || start>=count ? s :
   ints_set(ints_set(ints_set(ints_set(iterate(tf_fix,count,s),
      11004,91001),11005,count),11006,start),11007,n);
fn gs_lower_owned_layout_source(s:ints,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let n=tf_g(g,1),f=tf_g(g,2),e=tf_g(g,3) in
   ints_len(s)!=1048576 || tf_g(g,0)!=61101 || n<1 || n>28500 || f<1 || f>512 || e!=f ||
   ints_len(g)!=760000 || 9+26*n+44*f>ints_len(g) ? s :
   tf_finish(iterate(tf_function,f,ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),1,0),2,0),3,0),4,1000),g),e,f);
