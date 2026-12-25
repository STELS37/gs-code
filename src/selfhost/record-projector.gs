// Canonical typed record frontend for the selected linear owner grammar.
// s[0..]: status, job depth, code count, function ordinal, new labels.
// jobs [7900,10970); label -> row index [1200,7200); tp_mark [7300,7812); typed record ops at 11008.
fn tf_g(s:ints,i:int) -> int = ints_get(s,i,0);
fn tf_n(g:ints,id:int,k:int) -> int = id<1 || id>tf_g(g,1) ? 0 : tf_g(g,9+26*(id-1)+k);
fn tf_f(g:ints,id:int,k:int) -> int = id<1 || id>tf_g(g,2) ? 0 : tf_g(g,9+26*tf_g(g,1)+44*(id-1)+k);
fn tf_qt(g:ints,f:int,p:int) -> int = tf_f(g,f,24+p);
fn tf_pr_s(a:int,i:int,g:ints,f:int) -> int = (tf_qt(g,f,i)==3 || tf_qt(g,f,i)==5) ? a+1 : a;
fn tf_rr_s(a:int,i:int,g:ints,f:int) -> int = tf_qt(g,f,i)==3 ? a+1 : a;
fn tf_rr(g:ints,f:int,j:int) -> int = iterate(tf_rr_s,j,0,g,f);
fn tf_pr(g:ints,f:int,j:int) -> int = j+iterate(tf_pr_s,j,0,g,f);
fn tf_np(g:ints,id:int) -> int = tf_pr(g,id,tf_f(g,id,2));
fn tf_farg_s(old:int,k:int,g:ints,f:int,name:int) -> int = old>=0 ? old : tf_f(g,f,k+4)==name ? k : -1;
fn tf_farg(g:ints,f:int,name:int) -> int = iterate(tf_farg_s,tf_f(g,f,2),-1,g,f,name);
fn tf_slot(g:ints,f:int,name:int) -> int =
 let j=tf_farg(g,f,name) in j<0 ? -1 : tf_pr(g,f,j);
fn tf_region(g:ints,f:int,id:int) -> int =
 let j=tf_farg(g,f,tf_n(g,id,2)) in j<0 || tf_n(g,id,0)!=1 || tf_n(g,id,1)!=3 ||
 tf_qt(g,f,j)!=3 ? -1 : tf_pr(g,f,j);
fn tf_find(old:int,i:int,g:ints,name:int) -> int =
  tf_f(g,i+1,0)==name ? (old==0 ? i+1 : -1) : old;
fn tf_clr_fn(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,2064+i,0);
fn tf_idx_fn_step(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let nm=tf_f(g,i+1,0) in nm>=0 && nm<4096 ? ints_set(s,2064+nm,tf_g(s,2064+nm)==0 ? i+1 : -1) : s;
fn tf_find_fn(s:ints,g:ints,name:int) -> int =
  name>=0 && name<4096 ? tf_g(s,2064+name) : iterate(tf_find,tf_g(g,2),0,g,name);
fn tf_dyn_s(old:int,i:int,g:ints) -> int =
 let op=tf_n(g,i+1,0) in old==1 || op==46 || (op==42 && tf_n(g,i+1,12)==1) ? 1 : 0;
fn tf_label_now(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = id<1 || id>29000 ? tf_bad(s) : ints_set(s,(1011008+id),tf_g(s,2));
fn tf_tok(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let i=tf_g(s,2),p=(11008+5*i),f=tf_g(s,3) in
   i<0 || i>=200000 || f<1 || f>1024 ? tf_bad(s) :
   ints_set(tf_s5(s,p,op,a,b,c,f-1),2,i+1);
fn tf_set2(s:ints,a:int,b:int,c:int,d:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(ints_set(s,a,b),c,d);
fn tf_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ints_set(tf_set2(tf_set2(s,o,a,o+1,b),o+2,c,o+3,d),o+4,e);
fn tf_bad(s:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = ints_set(s,0,0);
fn tf_t0(s:ints,op:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(s,op,0,0,0);
fn tf_t1(s:ints,op:int,a:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(s,op,a,0,0);
fn tf_tok4(s:ints,o0:int,a0:int,b0:int,c0:int,o1:int,a1:int,b1:int,c1:int,o2:int,a2:int,b2:int,c2:int,o3:int,a3:int,b3:int,c3:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let i=tf_g(s,2),f=tf_g(s,3) in
   i<0 || i+3>=200000 || f<1 || f>1024 ? tf_bad(s) :
   tf_tok(tf_tok(tf_tok(tf_tok(s,o0,a0,b0,c0),o1,a1,b1,c1),o2,a2,b2,c2),o3,a3,b3,c3);
fn tf_job(s:ints,k:int,a:int,b:int,c:int,d:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let z=tf_g(s,1),p=1038336+5*z in z<0 || z>=2048 ? tf_bad(s) :
   ints_set(tf_s5(s,p,k,a,b,c,d),1,z+1);
fn tf_node(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = id<1 ? tf_bad(s) : tf_job(s,1,id,0,0,0);
fn tf_put(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_job(s,2,op,a,b,c);
fn tf_p0(s:ints,op:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_put(s,op,0,0,0);
fn tf_p1(s:ints,op:int,a:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_put(s,op,a,0,0);
fn tf_tag(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_job(s,3,id,0,0,0);
fn tf_bv(q:ints,op:int,b:int,c:int) -> ints ensures ints_len(result)==ints_len(q) = op==19 ? tf_p0(q,65) : op==20 ? tf_node(q,b) : tf_node(q,c);
fn tf_by(w:ints,op:int,b:int) -> ints ensures ints_len(result)==ints_len(w) = op==19 ? tf_node(w,b) : op==20 ? tf_p1(w,65,1) : tf_node(w,b);

fn tf_ld2(s:ints,a:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,32,a),32,a+1);
fn tf_st2(s:ints,a:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,33,a+1),33,a);
fn tf_mv(s:ints,a:int,b:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,32,a),33,b);
fn tf_l66(s:ints,a:int,v:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,32,a),66,v);
fn tf_var_go(s:ints,t:int,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = i<0 ? tf_bad(s) : t==3 ? s : t==5 ? tf_ld2(s,i) : tf_t1(s,32,i);

fn tf_var(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_var_go(s,tf_n(g,id,1),tf_slot(g,tf_g(s,3),tf_n(g,id,2)));
fn tf_lit(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let v=tf_n(g,id,3),t=tf_n(g,id,1) in
   t==2 ? tf_t1(s,65,v) : t==1 ? tf_tok(s,66,v,tf_n(g,id,6),0) : t==5 ? tf_t1(tf_t1(s,27,v),66,tf_n(g,id,6)) : tf_bad(s);
fn tf_tk4(s:ints,o0:int,a0:int,o1:int,a1:int,o2:int,a2:int,o3:int,a3:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_tok4(s,o0,a0,0,0,o1,a1,0,0,o2,a2,0,0,o3,a3,0,0);
fn tf_safe_addr(s:ints,k:int,r:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tk4(tf_l66(s,k,4),126,0,32,r+1,124,0,167,0);
fn tf_get_tail(s:ints,g:ints,l:int,r:int,z:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let k=tf_np(g,tf_g(s,3)),trap=320+tf_g(s,3),
     a=tf_tok(tf_tk4(s,33,k,32,k,32,r,84,0),4,0,0,l),
     b=tf_safe_addr(a,k,r),
     c=tf_tok(tf_t0(tf_tok(b,40,0,trap,0),172),5,0,0,z)
   in tf_label_now(c,l);
fn tf_store_tail_b(s:ints,k:int,v:int,l:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_label_now(tf_st3(tf_safe_addr(tf_tok(tf_t0(tf_tk4(tf_tok4(tf_tk4(ints_set(s,4,l),33,v,33,k,32,k,32,0),84,0,0,0,4,0,0,l,32,v,0,0,66,-2147483648,-1,0),83,0,32,v,66,2147483647,85,0),114),13,0,0,trap),k,0),v,trap),l);

fn tf_call_arg_go(s:ints,g:ints,j:int,id:int,p:int,ty:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ty!=tf_n(g,id,1) ? tf_bad(s) : ty!=3 ? tf_node(s,id) :
   p>=0 ? tf_p1(tf_p1(s,32,p+1),32,p) :
   ty==3 && j==0 && tf_f(g,tf_g(s,3),3)==3 ? tf_p0(tf_p1(s,32,1),32) : tf_bad(s);

fn tf_call_arg(s:ints,i:int,g:ints,node:int,n:int,callee:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,id=tf_n(g,node,6+j) in
   tf_call_arg_go(s,g,j,id,tf_region(g,tf_g(s,3),id),tf_qt(g,callee,j));
fn tf_apply_go(s:ints,g:ints,id:int,f:int,r:int,n:int,np:int,a:int) -> ints ensures ints_len(result)==ints_len(s) =
let fnm=tf_g(s,3),ft=tf_f(g,fnm,3),ra=tf_region(g,fnm,a),
 seed=tf_qt(g,f,0)==3 && ft==3 && ra<0,
 noreg=tf_g(g,4)==-1 && ft==3 && tf_qt(g,f,0)!=3 in
f<1 || f>=fnm || r!=tf_n(g,id,1) || n!=tf_f(g,f,2) || n<1 || n>20 || np<1 || np>24 || r==3 && !seed && !noreg && ra!=0 ? tf_bad(s) :
iterate(tf_call_arg,n,(let c=tf_put(r==3?tf_p0(s,26):(r==5?tf_p0(s,22):s),303,np,320+fnm,f) in seed?tf_node(c,a):c),g,id,n,f);

fn tf_apply(s:ints,g:ints,id:int) -> ints ensures ints_len(result)==ints_len(s) =
 let f=tf_find_fn(s,g,tf_n(g,id,4)) in
 tf_apply_go(s,g,id,f,tf_f(g,f,3),tf_n(g,id,5),tf_np(g,f),tf_n(g,id,6));

fn tf_count_gate(s:ints,k:int,t:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_t0(tf_l66(s,k,262144),86),13,0,0,t);
fn tf_spill_capture(s:ints,i:int,g:ints,node:int,n:int,k:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,ty=tf_n(g,tf_n(g,node,8+j),1) in
   ty==3 ? s : ty==5 ? tf_st2(s,k+2+2*j) : tf_t1(s,33,k+2+2*j);
fn tf_load_cap_go(s:ints,i:int,k:int,ty:int,p:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ty==3 ? (p<0 ? tf_bad(s) : tf_ld2(s,p)) :
     ty==5 ? tf_ld2(s,k+2+2*i) : tf_t1(s,32,k+2+2*i);

fn tf_load_capture(s:ints,i:int,g:ints,node:int,k:int,f:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let id=tf_n(g,node,8+i) in
   tf_load_cap_go(s,i,k,tf_n(g,id,1),tf_region(g,f,id));
fn tf_sc_go(s:ints,g:ints,j:int,id:int,step:int,ty:int,d:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ty!=tf_qt(g,step,j+d) ? tf_bad(s) : ty==3 ? s : tf_node(s,id);
fn tf_stage_capture(s:ints,i:int,g:ints,node:int,n:int,step:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,id=tf_n(g,node,8+j) in tf_sc_go(s,g,j,id,step,tf_n(g,id,1),2);
fn tf_stage_fold_capture(s:ints,i:int,g:ints,node:int,n:int,step:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let j=n-1-i,id=tf_n(g,node,8+j) in tf_sc_go(s,g,j,id,step,tf_n(g,id,1),3);
fn tf_iter_save(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? s : f5 ? tf_st2(s,acc) : tf_t1(s,33,acc);
fn tf_iter_pop(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? tf_t0(s,26) : f5 ? tf_st2(tf_t0(s,22),acc) : tf_t1(s,33,acc);
fn tf_iter_load(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? tf_t1(tf_t0(s,32),32,1) : f5 ? tf_ld2(s,acc) : tf_t1(s,32,acc);
fn tf_iter_done(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? s : f5 ? tf_ld2(s,acc) : tf_t1(s,32,acc);
fn tf_ld4(s:ints) -> ints
ensures ints_len(result)==ints_len(s)
= tf_tk4(s,32,0,66,4,126,0,167,0);
fn tf_put4(s:ints,o0:int,a0:int,b0:int,c0:int,o1:int,a1:int,b1:int,c1:int,o2:int,a2:int,b2:int,c2:int,o3:int,a3:int,b3:int,c3:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_put(tf_put(tf_put(tf_put(s,o0,a0,b0,c0),o1,a1,b1,c1),o2,a2,b2,c2),o3,a3,b3,c3);
fn tf_ld4_p(s:ints) -> ints
ensures ints_len(result)==ints_len(s)
= tf_put4(s,167,0,0,0,126,0,0,0,66,4,0,0,32,0,0,0);
fn tf_st3(s:ints,v:int,trap:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_tok(tf_t0(tf_t1(s,32,v),167),54,0,trap,0);
fn tf_hdr_idx(s:ints,trap:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_ld4_p(tf_put(tf_p0(s,172),40,0,trap,0));
fn tf_loop_hdr(c:ints,q:int,k:int,z:int) -> ints
ensures ints_len(result)==ints_len(c)
= tf_tok4(c,32,q,0,0,32,k,0,0,89,0,0,0,13,0,0,z);
fn tf_loop_inc(w:ints,q:int,l:int,z:int) -> ints
ensures ints_len(result)==ints_len(w)
= tf_label_now(tf_tok(tf_tk4(w,32,q,66,1,124,0,33,q),12,0,0,l),z);
fn tf_iter_z(b0:ints,g:ints,fnm:int,node:int,owned:bool,trap:int) -> ints
 ensures ints_len(result)==ints_len(b0)
 = owned && tf_f(g,fnm,3)==3 && tf_n(g,tf_n(g,node,7),0)==42 && tf_n(g,tf_n(g,node,7),3)==0 ?
     tf_tok(tf_t0(tf_t0(tf_ld4(b0),66),167),54,0,trap,0) : b0;
fn tf_iter_tail2(s:ints,g:ints,f:int,node:int,fnm:int,count:int,np:int,owned:bool,f5:bool,k:int,q:int,acc:int,l:int,z:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_iter_done(tf_loop_inc(tf_iter_pop(tf_tok(iterate(tf_load_capture,count,tf_t1(tf_iter_load(tf_loop_hdr(s,q,k,z),owned,f5,acc),32,q),g,node,k,fnm),303,np,trap,f),owned,f5,acc),q,l,z),owned,f5,acc);

fn tf_iter_tail(s:ints,g:ints,f:int,node:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let fnm=tf_g(s,3),count=tf_n(g,node,5)-2,np=tf_np(g,f),owned=tf_f(g,f,3)==3,f5=tf_f(g,f,3)==5,
      k=tf_np(g,fnm)+2,q=k+1,acc=k+14,l=tf_g(s,4)+1,z=l+1,trap=320+fnm in
  tf_iter_tail2(tf_label_now(tf_t1(tf_t0(tf_iter_z(tf_count_gate(tf_t1(tf_iter_save(iterate(tf_spill_capture,count,ints_set(s,4,z),g,node,count,k),owned,f5,acc),33,k),k,trap),g,fnm,node,owned,trap),66),33,q),l),g,f,node,fnm,count,np,owned,f5,k,q,acc,l,z,trap);


fn tf_fe_addr(d:ints,use_scr:bool,q:int,sr:int,soff:int,trap:int) -> ints ensures ints_len(result)==ints_len(d) = use_scr ? tf_t0(tf_t0(tf_tk4(d,32,q,66,4,126,0,32,soff),124),167) : tf_safe_addr(tf_tok4(d,32,q,0,0,32,sr,0,0,84,0,0,0,4,0,0,trap),q,sr);
fn tf_fe_end(el0:ints,use_scr:bool,elem:int,z:int) -> ints ensures ints_len(result)==ints_len(el0) = use_scr ? tf_tok4(el0,32,elem,0,0,66,0,0,0,81,0,0,0,13,0,0,z) : el0;

fn tf_fold_state(el:ints,owned:bool,acc:int) -> ints
ensures ints_len(result)==ints_len(el)
= owned ? tf_t1(tf_t0(el,32),32,1) : tf_t1(el,32,acc);
fn tf_fold_pop(v:ints,owned:bool,acc:int) -> ints
ensures ints_len(result)==ints_len(v)
= owned ? tf_t0(v,26) : tf_t1(v,33,acc);
fn tf_fold_end(h0:ints,use_scr:bool,dep:int,q:int,lpz:int,zpz:int,trap:int) -> ints
ensures ints_len(result)==ints_len(h0)
= use_scr ? (tf_label_now(tf_tok(tf_t1(tf_tok4(tf_tk4(tf_tk4(tf_tok4(tf_label_now(tf_tok4(tf_tok4(tf_tok4(tf_tk4(tf_tk4(h0,32,0,66,4,126,0,66,4),124,0,167,0,32,dep,167,0),54,0,trap,0,32,dep,0,0,66,0,0,0,81,0,0,0),4,0,0,zpz,32,0,0,0,66,4,0,0,126,0,0,0),167,0,0,0,40,0,trap,0,172,0,0,0,33,q,0,0),lpz),32,q,0,0,32,0,0,0,89,0,0,0,13,0,0,zpz),32,q,66,4,126,0,32,1),124,0,167,0,66,0,167,0),54,0,trap,0,32,q,0,0,66,1,0,0,124,0,0,0),33,q),12,0,0,lpz),zpz)) : h0;
fn tf_fold_out(h:ints,owned:bool,acc:int) -> ints
ensures ints_len(result)==ints_len(h)
= owned ? h : tf_t1(h,32,acc);
fn tf_fb_acc(spill:ints,owned:bool,acc:int) -> ints ensures ints_len(result)==ints_len(spill) = owned ? spill : tf_t1(spill,33,acc);
fn tf_fb_scr(b0:ints,use_scr:bool,dep:int,soff:int,base:int,q:int,k:int,lk:int,elem:int,lcp:int,zcp:int,trap:int) -> ints ensures ints_len(result)==ints_len(b0) = use_scr ? (tf_st3(tf_ld4(tf_label_now(tf_tok(tf_tk4(tf_tok4(tf_tk4(tf_tok4(tf_tk4(tf_tk4(tf_tok4(tf_label_now(tf_t1(tf_t0((tf_label_now(tf_t1(tf_t0(tf_t1(tf_tok4(tf_tk4(tf_tok4(tf_tok4(tf_tk4(tf_t0(tf_tk4(tf_tk4(tf_tk4(tf_tok4(tf_tk4(tf_tk4(tf_tok4(tf_tk4(b0,32,0,66,4,126,0,66,4),124,0,0,0,167,0,0,0,40,0,trap,0,172,0,0,0),33,dep,32,0,66,4,126,0),66,4,124,0,167,0,32,dep),66,1,0,0,124,0,0,0,167,0,0,0,54,0,trap,0),32,0,66,4,126,0,66,8),124,0,32,dep,32,0,66,4),126,0,126,0,124,0,33,soff),66),33,base,32,dep,66,0,81,0),13,0,0,lk,32,0,0,0,66,12,0,0,126,0,0,0),66,8,0,0,124,0,0,0,167,0,0,0,40,0,trap,0),172,0,33,base,32,0,66,4),126,0,0,0,167,0,0,0,40,0,trap,0,172,0,0,0),32,base),125),33,k),lk)),66),33,q),lcp),32,q,0,0,32,k,0,0,89,0,0,0,13,0,0,zcp),32,base,32,q,124,0,66,4),126,0,32,1,124,0,167,0),40,0,trap,0,172,0,0,0,33,elem,0,0,32,q,0,0),66,4,126,0,32,soff,124,0),167,0,0,0,32,elem,0,0,167,0,0,0,54,0,trap,0),32,q,66,1,124,0,33,q),12,0,0,lcp),zcp)),base,trap)) : b0;
fn tf_fold_tail_go(s:ints,g:ints,f:int,node:int,fnm:int,count:int,np:int,owned:bool,sr:int,use_scr:bool,k:int,l:int,z:int) -> ints
ensures ints_len(result)==ints_len(s)
= (let q__99115=k+1,acc=k+10,elem=k+11,soff=k+12,dep=k+13,base=k+14,lcp=z+1,zcp=lcp+1,lk=zcp+1,trap=320+fnm in
 (let q__99112__99115=k+1,acc=k+10,elem=k+11,soff=k+12,dep=k+13,
      lpz=z+4,zpz=lpz+1,trap=320+fnm in
  tf_fold_out(tf_fold_end(tf_loop_inc(tf_fold_pop(tf_tok(iterate(tf_load_capture,count,tf_t1(tf_t1(tf_fold_state((tf_fe_end(tf_t1(tf_t0(tf_tok(tf_fe_addr((tf_loop_hdr(tf_label_now(tf_t1(tf_t0((tf_fb_scr(tf_count_gate(tf_mv(tf_fb_acc(iterate(tf_spill_capture,count,(ints_set(s,4,use_scr ? z+5 : z)),g,node,count,k),owned,acc),sr,k),k,trap),use_scr,dep,soff,base,q__99115,k,lk,elem,lcp,zcp,trap)),66),33,q__99112__99115),l),q__99112__99115,k,z)),use_scr,q__99112__99115,sr,soff,trap),40,0,trap,0),172),33,elem),use_scr,elem,z)),owned,acc),32,elem),32,q__99112__99115),g,node,k,fnm),303,np,trap,f),owned,acc),q__99112__99115,l,z),use_scr,dep,q__99112__99115,lpz,zpz,trap),owned,acc)));

fn tf_fold_tail_b(s:ints,g:ints,f:int,node:int,fnm:int,owned:bool,sr:int) -> ints
ensures ints_len(result)==ints_len(s)
= sr<0 ? tf_bad(s) :
  tf_fold_tail_go(s,g,f,node,fnm,tf_n(g,node,5)-2,tf_np(g,f),owned,sr,owned && sr==0 && tf_f(g,fnm,3)==3,tf_np(g,fnm)+2,tf_g(s,4)+1,tf_g(s,4)+2);

fn tf_prepend_tail2(s:ints,k:int,val:int,len:int,idx:int,tmp:int,l:int,z:int,trap:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_tok(tf_tk4(tf_ld4(tf_st3(tf_safe_addr(tf_t1(tf_t0(tf_label_now(tf_tok(tf_t1(tf_tok4(tf_t0(tf_t1(tf_safe_addr(tf_t1(tf_t0(tf_tok(tf_safe_addr(tf_tk4(tf_tok4(s,32,idx,0,0,66,0,0,0,85,0,0,0,4,0,0,z),32,idx,66,1,125,0,33,tmp),tmp,0),40,0,trap,0),172),33,k),idx,0),32,k),167),54,0,trap,0,32,idx,0,0,66,1,0,0,125,0,0,0),33,idx),12,0,0,l),z),66),33,idx),idx,0),val,trap)),32,len,66,1,124,0,167,0),54,0,trap,0);



fn tf_ce_idx(j:ints,k:int,trap:int) -> ints ensures ints_len(result)==ints_len(j) = k==0 ? tf_hdr_idx(j,trap) : tf_hdr_idx(tf_p1(tf_p0(j,124),66,k),trap);
fn tf_concat_elem(s:ints,i:int,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let argc=tf_n(g,id,3),k=argc-1-i,v=tf_n(g,id,8+k),b=tf_n(g,id,7),trap=320+tf_g(s,3) in
   tf_node(tf_ce_idx(tf_node(tf_job((i==0 ? tf_ld4_p(tf_hdr_idx(tf_put4(s,54,0,trap,0,167,0,0,0,124,0,0,0,66,argc,0,0),trap)) : s),5,0,0,0,0),v),k,trap),b);
fn tf_bin(s:ints,op:int,a:int,b:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_node(tf_node(tf_p0(s,op),b),a);
fn tf_op42(s:ints,g:ints,id:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let n3=tf_n(g,id,3) in
   b>0 && c>0 && tf_f(g,tf_g(s,3),3)==3 ? (n3==0-1 ? tf_node(tf_node(tf_job(s,8,0,0,0,0),c),b) : tf_n(g,id,12)==1 && n3>=1 && n3<=4 ? iterate(tf_concat_elem,n3,s,g,id) : s) : s;




fn tf_op7_end(z0:ints,r:int,a:int) -> ints ensures ints_len(result)==ints_len(z0) = r>=0 ? z0 : tf_node(z0,a);
fn tf_op6_go(s:ints,g:ints,a:int,r:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let fnm=tf_g(s,3) in
   r==0 && tf_f(g,fnm,3)==3 && tf_g(s,8)==1 ? tf_t0(tf_tok(tf_ld4(s),40,0,320+fnm,0),172) :
   r>=0 || (tf_n(g,a,0)==42 && tf_n(g,a,1)==3) ? tf_t1(s,r>=0?32:66,r>=0?r:tf_n(g,a,3)) :
   tf_n(g,a,1)!=3 || tf_f(g,fnm,3)!=3 ? tf_bad(s) : tf_node(tf_p0(s,32),a);


fn tf_op7_go(s:ints,g:ints,a:int,b:int,c:int,r:int,l:int,z:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = r<0 && (tf_n(g,a,1)!=3 || tf_f(g,tf_g(s,3),3)!=3) ? tf_bad(s) :
   tf_op7_end(tf_node(tf_job(tf_node(tf_tag(ints_set(s,4,z),z),c),4,l,r>=0?r:0,z,0),b),r,a);



fn tf_46_end(z:ints,g:ints,f46:int,fnm:int,f:int) -> ints ensures ints_len(result)==ints_len(z) = f46==1 && tf_f(g,fnm,3)==3 && tf_f(g,f,3)==3 ? tf_p0(tf_p1(tf_put4(tf_hdr_idx(tf_p0(tf_put(z,54,0,320+fnm,0),167),320+fnm),167,0,0,0,124,0,0,0,66,8,0,0,126,0,0,0),66,12),32) : z;
fn tf_46_stage(s:ints,g:ints,id:int,f:int,n:int,f46:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = f46==1 ? iterate(tf_stage_fold_capture,n-2,tf_job(s,7,f,id,0,0),g,id,n-2,f) :
            iterate(tf_stage_capture,n-2,tf_job(s,6,f,id,0,0),g,id,n-2,f);
fn tf_op4_46_go(s:ints,g:ints,id:int,f:int,ty:int,a:int,b:int,n:int,f46:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = f<1 || f>=tf_g(s,3) || tf_f(g,f,3)!=ty || tf_qt(g,f,0)!=ty || tf_qt(g,f,1)!=1 || (f46==1 && tf_qt(g,f,2)!=1) || tf_n(g,b,1)!=ty ||
   tf_n(g,a,1)!=1+2*f46 || n<2 || n>20-f46 || tf_f(g,f,2)!=n+f46 || tf_np(g,f)>24 ? tf_bad(s) :
   tf_46_end(tf_node(tf_node(tf_46_stage(s,g,id,f,n,f46),b),a),g,f46,tf_g(s,3),f);

fn tf_op4_46(s:ints,g:ints,id:int,op:int,ty:int,a:int,b:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let f46=op==46 ? 1 : 0,f=tf_find_fn(s,g,tf_n(g,id,4)) in
   tf_op4_46_go(s,g,id,f,ty,a,b,n,f46);
fn tf_expr_go(s:ints,g:ints,id:int,op:int,ty:int,a:int,b:int,c:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = op==1 ? tf_var(s,g,id) : op==2 ? tf_lit(s,g,id) :
   op==3 ? tf_apply(s,g,id) : op==5 || op>=19 && op<=20 ? (let l__97030=tf_g(s,4)+1,z=l__97030+1 in tf_node(tf_put(tf_by(tf_put(tf_tag(tf_bv(tf_tag(ints_set(s,4,z),z),op,b,c),l__97030),5,0,0,z),op,b),4,0,0,l__97030),a)) :
   op==4 || op==46 ? tf_op4_46(s,g,id,op,ty,a,b,n) :
   (let n__97049=tf_n(g,id,5) in
   op==6 ? (tf_op6_go(s,g,a,tf_region(g,tf_g(s,3),a))) :
   op==7 && tf_n(g,c,1)==1 ? (let l__97020__97049=tf_g(s,4)+1 in
   tf_op7_go(s,g,a,b,c,tf_region(g,tf_g(s,3),a),l__97020__97049,l__97020__97049+1)) :
   op==8 && ty==3 ? tf_node(tf_node(tf_node(tf_job(s,5,0,0,0,0),a),c),b) :
   (op==12 || op==21) && n__97049==1 ? tf_node(op==12?tf_p0(tf_t0(s,66),125):tf_p0(s,69),a) :
   (let n__97052=tf_n(g,id,5) in
   op==28 && ty==5 && n__97052==2 ? tf_bin(s,28,a,b) :
   op==29 && ty==5 && n__97052==3 ? tf_node(tf_node(tf_node(tf_p0(s,24),c),b),a) :
   op==44 && n__97052==1 ? tf_node(tf_p0(s,25),a) :
  op==36 && n__97052==1 ? tf_node(s,a) :
   op==30 && ty==6 ? tf_p1(s,66,tf_n(g,id,3)) :
   (op==37 || op==45) && n__97052==3 ? tf_node(s,c) :
   (op==42 && ty==3 && ((tf_n(g,id,3)>=0-1 && tf_n(g,id,3)<=4) || tf_g(g,4)==-1) ? tf_op42(s,g,id,b,c) :
   op==47 && ty==3 ? s :
   let k__98039=(op>=9 && op<=11 ? op+115 :
   op>=13 && op<=14 ? op+((tf_n(g,a,1))==2?57:68) : op==15 ? 83 :
   op==16 ? 87 : op==17 ? 85 : op==18 ? 89 : op>=22 && op<=24 ? (op==22 ? 130 : op+110) : op>=32 && op<=34 ? op+95 : op>=48 && op<=52 ? op+87 : 0) in k__98039==0 || n__97052!=2 ? tf_bad(s) : tf_bin(s,k__98039,a,b))));


fn tf_dispatch_b(s:ints,g:ints,k:int,a:int,b:int,c:int,d:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = k==1 ? (tf_expr_go(s,g,a,tf_n(g,a,0),tf_n(g,a,1),tf_n(g,a,6),tf_n(g,a,7),tf_n(g,a,8),tf_n(g,a,5))) : k==2 ? tf_tok(s,a,b,c,d) : k==3 ? tf_label_now(s,a) :
   k==4 ? tf_get_tail(s,g,a,b,c) : k==5 ? (let k__97022=tf_np(g,tf_g(s,3)) in tf_store_tail_b(s,k__97022,k__97022+1,tf_g(s,4)+1,320+tf_g(s,3))) : k==6 ? tf_iter_tail(s,g,a,b) : k==7 ? (let fnm__97032=tf_g(s,3),owned=tf_f(g,a,3)==3,r=tf_region(g,fnm__97032,tf_n(g,b,6)) in
  tf_fold_tail_b(s,g,a,b,fnm__97032,owned,r>=0 ? r : (owned ? 0 : 0-1))) : k==8 ? (let fnm__98038=tf_g(s,3),k=tf_np(g,fnm__98038)+2,val=k+13,len=k+14,idx=k+15,tmp=k+16,
     l=tf_g(s,4)+1,z=l+1,trap=320+fnm__98038 in
  tf_prepend_tail2(tf_label_now(tf_t1(tf_t1(tf_t1(tf_tk4(tf_tk4(tf_t0(tf_tok(tf_ld4(tf_t1(ints_set(s,4,z),33,val)),40,0,trap,0),172),33,len,32,val,32,val,32,len),66,1,124,0,81,0,125,0),33,val),32,len),33,idx),l),k,val,len,idx,tmp,l,z,trap)) : tf_bad(s);
fn tf_dispatch(s:ints,g:ints,p:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_dispatch_b(s,g,tf_g(s,p),tf_g(s,p+1),tf_g(s,p+2),tf_g(s,p+3),tf_g(s,p+4));
fn tf_tick(s:ints,i:int,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=1038336+5*(tf_g(s,1)-1),z=tf_g(s,1) in
   tf_g(s,0)!=1 || z==0 ? s : tf_dispatch(ints_set(s,1,z-1),g,p);
fn tf_extent_eq(s:ints,slot:int,exact:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_t0(tf_l66(s,slot,exact),85),13,0,0,trap);
fn tf_reg_sz(g:ints,r:int) -> int =
  r>=0 && r<=2 ? tf_g(g,5+r) :
  r>=3 && r<=7 && tf_g(g,4)<-3 && tf_g(g,4)>-1000 ? tf_g(g,9+26*tf_g(g,1)+44*tf_g(g,2)+r-3) : 0;
fn tf_reg_off_s(a:int,k:int,g:ints) -> int = a+tf_reg_sz(g,k);
fn tf_gate_loan_go(s:ints,g:ints,i:int,f:int,region:int,t:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_qt(g,f,i)!=3 ? s : region<0 || region>7 ? tf_bad(s) :
  let p=region+region,n=tf_reg_sz(g,region),at=4*iterate(tf_reg_off_s,region,0,g) in
  n<1 ? tf_bad(s) : tf_extent_eq(tf_extent_eq(s,p,n,t),p+1,at,t);

fn tf_gate_loan(s:ints,i:int,g:ints,f:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_gate_loan_go(s,g,i,f,tf_rr(g,f,i),320+f);
fn tf_gate_b(s:ints,f:int,g:ints,owner:int,a:int,b:int,c:int,d:int,e:int,f2:int,g2:int,extent:int) -> ints
ensures ints_len(result)==ints_len(s)
= owner<1 || owner>2097152 || a<0 || a>2097152 || (b<0 || b>524288) || (c<0 || c>524288) || (d<0 || d>524288) || (e<0 || e>524288) || (f2<0 || f2>524288) || (g2<0 || g2>524288) || extent!=4*(owner+a+b+c+d+e+f2+g2) ? tf_bad(s) :
  tf_tok4(iterate(tf_gate_loan,tf_f(g,f,2),s,g,f),304,0,0,0,66,(extent==4*owner && tf_f(g,f,3)==3) ? 4*extent : extent,0,0,85,0,0,0,13,0,0,320+f);
// Public record vectors group region descriptors before scalar parameters.
// Normalize them into the internal logical order once, at the root entry.
fn tf_public_save(s:ints,i:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_mv(s,i,np+i);
fn tf_pp_hi(a:ints,hi:bool,np:int,incoming:int,p:int) -> ints
 ensures ints_len(result)==ints_len(a)
 = hi ? tf_mv(a,np+incoming+1,p+1) : a;
fn tf_pp_emit(s:ints,g:ints,f:int,i:int,np:int,p:int,r:int,total:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let incoming=tf_qt(g,f,i)==3 ? r+r : (total+total)+p-(r+r) in
   tf_pp_hi(tf_mv(s,np+incoming,p),tf_qt(g,f,i)==3 || tf_qt(g,f,i)==5,np,incoming,p);

fn tf_public_param(s:ints,i:int,g:ints,f:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=tf_pr(g,f,i),r=tf_rr(g,f,i),total=tf_rr(g,f,tf_f(g,f,2)) in
   r<0 || r>2147483647 || total<0 || total>2147483647 ? tf_bad(s) :
   tf_pp_emit(s,g,f,i,np,p,r,total);
fn tf_public_normalize(s:ints,g:ints,f:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = iterate(tf_public_param,tf_f(g,f,2),iterate(tf_public_save,np,s,np),g,f,np);
fn tf_done(s:ints,own:bool,is5:bool,f:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_g(s,0)!=1 || tf_g(s,1)!=0 ? tf_bad(s) :
   tf_t0(tf_label_now(tf_t0((own ? tf_t1(s,65,1) : s),is5 ? 23 : 305),320+f),306);
// Optional proof-bound pure-scalar DAG lowering. Supports pure scalar ops,
// short-circuit bool ops, and calls to earlier scalar helpers. Mark backward
// in a 512-node window [lo,root], assign compact frame slots in s[16..527],
// and emit each marked node once. Falls back cleanly to tf_tick when ineligible.
fn tp_clr(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,1040+i,0);
fn tp_mark_arg(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let x=tf_n(g,id,6+j) in
  tf_g(s,5)!=1 || x<lo || x>=id || tf_n(g,x,1)==3 ? ints_set(s,5,0) : ints_set(s,1040+(x-lo),1);
fn tp_mark_set(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,1040+(tf_n(g,id,6+j)-lo),1);
fn tp_mark_call(s:ints,g:ints,id:int,lo:int,arity:int) -> ints
ensures ints_len(result)==ints_len(s)
= let f=tf_find_fn(s,g,tf_n(g,id,4)) in
  f<1 || f>=tf_g(s,3) || tf_f(g,f,3)==3 || tf_f(g,f,3)!=tf_n(g,id,1) || arity!=tf_f(g,f,2) || arity<1 || arity>20 || tf_np(g,f)<1 || tf_np(g,f)>24 ?
    ints_set(s,5,0) : iterate(tp_mark_arg,arity,s,g,id,lo);
fn tp_mark_emit(s:ints,g:ints,id:int,lo:int,arity:int) -> ints
ensures ints_len(result)==ints_len(s)
= iterate(tp_mark_set,arity<3?arity:3,s,g,id,lo);


fn tp_mark_d(s:ints,g:ints,id:int,lo:int,arity:int,k:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_g(s,5)!=1 || tf_g(s,1040+(id-lo))!=1 ? s :
  tf_n(g,id,1)==3 ? ints_set(s,5,0) :
  k==3 ? tp_mark_call(s,g,id,lo,arity) :
  (let a__97053=tf_n(g,id,6),b=tf_n(g,id,7),c=tf_n(g,id,8) in
  !(k>=1 && k<=2 || k==5 || k>=9 && k<=24 || k>=28 && k<=30 || k>=36 && k<=37 || k>=44 && k<=45 || k>=32 && k<=34 || k>=48 && k<=52) ||
  arity>=1 && (a__97053<lo || a__97053>=id) || arity>=2 && (b<lo || b>=id) || arity>=3 && (c<lo || c>=id) ?
    ints_set(s,5,0) :
  tp_mark_emit(s,g,id,lo,arity));

fn tp_mark(s:ints,i:int,g:ints,n:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=n-i in
  tp_mark_d(s,g,id,tf_g(s,6),tf_n(g,id,5),tf_n(g,id,0));
fn tp_assign(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let c=tf_g(s,7),lo=tf_g(s,6),step=tf_n(g,lo+i,1)==5 ? 2 : 1 in
  tf_g(s,1040+i)!=1 ? s : tf_set2(s,16+i,c,7,c+step);
fn tp_cond_arm(s:ints,v:int,ty5:bool) -> ints ensures ints_len(result)==ints_len(s) = ty5 ? tf_ld2(s,v) : tf_t1(s,32,v);
fn tp_cond(s:ints,a:int,b:int,c:int,ty5:bool) -> ints
ensures ints_len(result)==ints_len(s)
= let l=tf_g(s,4)+1,z=l+1 in
  tf_label_now(tp_cond_arm(tf_label_now(tf_tok(tp_cond_arm(tf_tok(tf_t1(ints_set(s,4,z),32,a),4,0,0,l),b,ty5),5,0,0,z),l),c,ty5),z);
fn tp_bool_arm(s:ints,v:int,is_v:bool,k:int) -> ints ensures ints_len(result)==ints_len(s) = is_v ? tf_t1(s,32,v) : (k==1 ? tf_t1(s,65,1) : tf_t0(s,65));

fn tp_push_arg(s:ints,j:int,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=tf_g(s,6),x=tf_n(g,id,6+j) in
  let slot=np+tf_g(s,16+(x-lo)) in tf_n(g,x,1)==5 ? tf_ld2(s,slot) : tf_t1(s,32,slot);
fn tp_op_call(s:ints,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let callee=tf_find_fn(s,g,tf_n(g,id,4)),arity=tf_n(g,id,5),
      pushed=iterate(tp_push_arg,arity,s,g,id,np) in
  (let c=tf_tok(pushed,303,tf_np(g,callee),320+tf_g(s,3),callee) in tf_f(g,callee,3)==5 ? tf_t0(c,22) : c);


fn tp_tk4_end(z:ints,k:int) -> ints
 ensures ints_len(result)==ints_len(z)
 = k==28 ? tf_t0(z,28) : tf_t1(z,29,k==14?1:0);
fn tp_op_go(s:ints,g:ints,id:int,np:int,k:int,a:int,b:int,c:int) -> ints
ensures ints_len(result)==ints_len(s)
= k==5 ? tp_cond(s,a,b,c,tf_n(g,id,1)==5) :
  k>=19&&k<=20 ? (let l__97040=tf_g(s,4)+1,z=l__97040+1 in
  tf_label_now(tp_bool_arm(tf_label_now(tf_tok(tp_bool_arm(tf_tok(tf_t1(ints_set(s,4,z),32,a),4,0,0,l__97040),b,k==19,1),5,0,0,z),l__97040),b,k!=19,0),z)) :
  k==21 ? tf_t0(tf_t1(s,32,a),69) :
  k==28 || (k>=13&&k<=14 && tf_n(g,tf_n(g,id,6),1)==5) ? tp_tk4_end(tf_tk4(s,32,a,32,a+1,32,b,32,b+1),k) :
  k==29 ? tf_t0(tf_t1(tf_t1(tf_ld2(s,a),32,b),32,c),24) :
  (k==44 ? tf_t0(tf_ld2(s,a),25) :
  k==36 ? tf_t1(s,32,a) :
  k==37 || k==45 || k==30 ? tf_t1(s,k==30?66:32,k==30?tf_n(g,id,3):c) :
  k==12 ? tf_t0(tf_t1(tf_t0(s,66),32,a),125) :
  k==3 ? tp_op_call(s,g,id,np) :
  let op__98043=(k>=9 && k<=11 ? k+115 :
   k>=13 && k<=14 ? k+((tf_n(g,tf_n(g,id,6),1))==2?57:68) : k==15 ? 83 :
   k==16 ? 87 : k==17 ? 85 : k==18 ? 89 : k>=22 && k<=24 ? (k==22 ? 130 : k+110) : k>=32 && k<=34 ? k+95 : k>=48 && k<=52 ? k+87 : 0) in op__98043==0 ? tf_bad(s) :
  tf_t0(tf_t1(tf_t1(s,32,a),32,b),op__98043));

fn tp_op(s:ints,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=tf_g(s,6),k=tf_n(g,id,0) in
  k==2 ? tf_lit(s,g,id) : k==1 ? tf_var(s,g,id) :
  tp_op_go(s,g,id,np,k,np+tf_g(s,16+(tf_n(g,id,6)-lo)),np+tf_g(s,16+(tf_n(g,id,7)-lo)),np+tf_g(s,16+(tf_n(g,id,8)-lo)));

fn tp_row_st(v:ints,ty:int,slot:int) -> ints ensures ints_len(result)==ints_len(v) = ty==5 ? tf_st2(v,slot) : tf_t1(v,33,slot);
fn tp_row(s:ints,i:int,g:ints,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+i,np=tf_np(g,tf_g(s,3)),slot=np+tf_g(s,16+i) in
  tf_g(s,0)!=1 || tf_g(s,1040+i)!=1 ? s :
  tp_row_st(tp_op(s,g,id,np),tf_n(g,id,1),slot);
fn tp_is_br(k:int) -> int = (k==5 || k==19 || k==20) ? 1 : 0;
fn tp_has_br_s(a:int,i:int,g:ints,lo:int,s:ints) -> int = a==1 ? 1 : (tf_g(s,1040+i)==1 && tp_is_br(tf_n(g,lo+i,0))==1 ? 1 : 0);
fn tp_em_clr(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,6160+i,0);
fn tp_bm_clr(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,7184+i,0);
fn tp_lw_push(s:ints,k:int,a:int,b:int,c:int) -> ints
ensures ints_len(result)==ints_len(s)
= let sp=tf_g(s,9),p=8208+4*sp in
  tf_g(s,0)!=1 || sp<0 || sp>=690 ? tf_bad(s) :
  ints_set(tf_set2(tf_set2(s,p,k,p+1,a),p+2,b,p+3,c),9,sp+1);
fn tp_bm_set(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let x=tf_n(g,id,6+j) in
  x<lo || x>=id || tf_g(s,6160+(x-lo))!=0 ? s : ints_set(s,7184+(x-lo),1);
fn tp_bm_mark_one(s:ints,i:int,g:ints,lo:int,target:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=target-i,k=tf_n(g,id,0),ar=tf_n(g,id,5) in
  tf_g(s,7184+(id-lo))!=1 || tf_g(s,6160+(id-lo))!=0 ? s :
  tp_is_br(k)==1 ? tp_bm_set(s,0,g,id,lo) :
  k==3 ? iterate(tp_bm_set,ar,s,g,id,lo) :
  iterate(tp_bm_set,ar<3?ar:3,s,g,id,lo);
fn tp_le_br_arm(s:ints,g:ints,lo:int,np:int,id:int,k:int,d:int,l:int,z:int) -> ints
ensures ints_len(result)==ints_len(s)
= let a=tf_n(g,id,6),b=tf_n(g,id,7),c=tf_n(g,id,8),sa=np+tf_g(s,16+(a-lo)),sid=np+tf_g(s,16+(id-lo)) in
  let s0=tf_tok(tf_t1(s,32,sa),4,0,0,l) in
  let s1=tp_lw_push(s0,k==5?5:0,c,id,0) in
  let s2=tp_lw_push(s1,k==5?1:k==19?4:5,k==5?c:k==19?0:b,k==5?d+1:k==19?sid:id,0) in
  let s3=tp_lw_push(s2,k==20?1:3,k==20?b:l,d+1,0) in
  let s4=tp_lw_push(s3,k==20?3:2,k==20?l:z,k==20?d+1:0,0) in
  let s5=tp_lw_push(s4,k==20?2:5,k==20?z:b,k==20?0:id,0) in
  tp_lw_push(s5,k==20?4:1,k==20?1:b,k==20?sid:d+1,0);
fn tp_le_br(s:ints,g:ints,lo:int,np:int,target:int,id:int,k:int,d:int) -> ints
ensures ints_len(result)==ints_len(s)
= let l=tf_g(s,4)+1,z=l+1 in
  let s1=tf_set2(s,4,z,10,1) in
  let s2=id!=target ? tp_lw_push(s1,1,target,d,0) : s1 in
  tp_le_br_arm(tp_lw_push(s2,6,id,d,z),g,lo,np,id,k,d,l,z);
fn tp_le_fwd(s:ints,i:int,g:ints,lo:int,np:int,target:int,d:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+i,k=tf_n(g,id,0),slot=np+tf_g(s,16+i) in
  tf_g(s,0)!=1 || tf_g(s,10)!=0 || tf_g(s,7184+i)!=1 || tf_g(s,6160+i)!=0 ? s :
  tp_is_br(k)==1 ? tp_le_br(s,g,lo,np,target,id,k,d) :
  ints_set(tp_row_st(tp_op(s,g,id,np),tf_n(g,id,1),slot),6160+i,d);
fn tp_le_eval(s:ints,g:ints,lo:int,np:int,target:int,d:int) -> ints
ensures ints_len(result)==ints_len(s)
= let ok=target>=lo ? 1 : 0,ti=ok==1?target-lo:0,cnt=ok==1?ti+1:0 in
  ok==0 || tf_g(s,6160+ti)!=0 ? s :
  iterate(tp_le_fwd,cnt,ints_set(iterate(tp_bm_mark_one,cnt,ints_set(iterate(tp_bm_clr,cnt,s),7184+ti,1),g,lo,target),10,0),g,lo,np,target,d);
fn tp_le_copy(s:ints,g:ints,lo:int,np:int,src:int,dst:int) -> ints
ensures ints_len(result)==ints_len(s)
= src==dst || src<lo || dst<lo ? s :
  let ss=np+tf_g(s,16+(src-lo)),sd=np+tf_g(s,16+(dst-lo)) in
  tf_n(g,dst,1)==5 ? tf_st2(tf_ld2(s,ss),sd) : tf_t1(tf_t1(s,32,ss),33,sd);
fn tp_em_clr_d(s:ints,i:int,d:int) -> ints
ensures ints_len(result)==ints_len(s)
= d>0 && tf_g(s,6160+i)==d ? ints_set(s,6160+i,0) : s;
fn tp_le_exec(s:ints,g:ints,lo:int,span:int,np:int,k:int,a:int,b:int,c:int) -> ints
ensures ints_len(result)==ints_len(s)
= k==0 ? s :
  k==1 ? tp_le_eval(s,g,lo,np,a,b) :
  k==2 ? tf_tok(s,5,0,0,a) :
  k==3 ? tf_label_now(iterate(tp_em_clr_d,span,s,b),a) :
  k==4 ? tf_t1(tf_t1(s,65,a),33,b) :
  k==5 ? tp_le_copy(s,g,lo,np,a,b) :
  k==6 ? ints_set(tf_label_now(iterate(tp_em_clr_d,span,s,b+1),c),6160+(a-lo),b) :
  tf_bad(s);
fn tp_le_step(s:ints,i:int,g:ints,lo:int,span:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let sp=tf_g(s,9) in
  tf_g(s,0)!=1 || sp<=0 ? s :
  let p=8208+4*(sp-1) in
  tp_le_exec(ints_set(s,9,sp-1),g,lo,span,np,tf_g(s,p),tf_g(s,p+1),tf_g(s,p+2),tf_g(s,p+3));
fn tp_ld_root(s:ints,g:ints,root:int,slot:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_n(g,root,1)==5 ? tf_ld2(s,slot) : tf_t1(s,32,slot);
fn tp_lazy_root_end(s1:ints,g:ints,root:int,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s1)
= tf_g(s1,9)!=0 ? tf_bad(s1) : tp_ld_root(s1,g,root,np+tf_g(s1,16+(root-lo)));
fn tp_lazy_root(s:ints,g:ints,root:int,lo:int,span:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_lazy_root_end(iterate(tp_le_step,4096,tp_lw_push(ints_set(iterate(tp_em_clr,span,s),9,0),1,root,1,0),g,lo,span,np),g,root,lo,np);
fn tp_uc_inc(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let x=tf_n(g,id,6+j) in
  x<lo || x>=id ? s : ints_set(s,7184+(x-lo),tf_g(s,7184+(x-lo))+1);
fn tp_uc_row(s:ints,i:int,g:ints,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+i,k=tf_n(g,id,0),ar=tf_n(g,id,5) in
  tf_g(s,1040+i)!=1 ? s :
  iterate(tp_uc_inc,k==3?ar:(ar<3?ar:3),s,g,id,lo);
fn tp_is_sh_br(a:int,i:int,g:ints,lo:int,s:ints) -> int
= a==1 ? 1 : (tf_g(s,1040+i)==1 && tp_is_br(tf_n(g,lo+i,0))==1 && tf_g(s,7184+i)>1 ? 1 : 0);
fn tp_sh_clr_h(s:ints,i:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,8208+i,-1);
fn tp_sh_lca_step(a:int,i:int,s:ints) -> int =
  let b1=(a/4096)-1,b2=(a%4096)-1 in
  b1==b2 || b1==-1 || b2==-1 ? a :
  b1<b2 ? (tf_g(s,6160+((b1/2)-1))+1)*4096+(b2+1) :
  (b1+1)*4096+(tf_g(s,6160+((b2/2)-1))+1);
fn tp_sh_lca(s:ints,b1:int,b2:int) -> int =
  b1==0 ? b2 : b2==0 ? b1 : b1==b2 ? b1 : b1==-1 || b2==-1 ? -1 :
  let res=iterate(tp_sh_lca_step,256,(b1+1)*4096+(b2+1),s) in
  let r1=(res/4096)-1,r2=(res%4096)-1 in
  r1==r2 ? r1 : -1;
fn tp_sh_merge(s:ints,x:int,lo:int,id:int,blk:int) -> ints
ensures ints_len(result)==ints_len(s)
= x<lo || x>=id || tf_g(s,1040+(x-lo))!=1 ? s :
  let xi=x-lo,old=tf_g(s,6160+xi) in
  old==blk ? s : ints_set(s,6160+xi,tp_sh_lca(s,old,blk));
fn tp_sh_merge_j(s:ints,j:int,g:ints,id:int,lo:int,blk:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_sh_merge(s,tf_n(g,id,6+j),lo,id,blk);
fn tp_sh_dom_one(s:ints,i:int,g:ints,lo:int,root:int) -> ints
ensures ints_len(result)==ints_len(s)
= let idx=(root-lo)-i,id=lo+idx,d=tf_g(s,6160+idx) in
  tf_g(s,1040+idx)!=1 || d==0 ? s :
  let k=tf_n(g,id,0),ar=tf_n(g,id,5),base=2*(idx+1) in
  k==5 ? tp_sh_merge(tp_sh_merge(tp_sh_merge(s,tf_n(g,id,6),lo,id,d),tf_n(g,id,7),lo,id,base),tf_n(g,id,8),lo,id,base+1) :
  k==19 ? tp_sh_merge(tp_sh_merge(s,tf_n(g,id,6),lo,id,d),tf_n(g,id,7),lo,id,base) :
  k==20 ? tp_sh_merge(tp_sh_merge(s,tf_n(g,id,6),lo,id,d),tf_n(g,id,7),lo,id,base+1) :
  iterate(tp_sh_merge_j,k==3?ar:(ar<3?ar:3),s,g,id,lo,d);
fn tp_sh_link_one(s:ints,i:int,span:int) -> ints
ensures ints_len(result)==ints_len(s)
= let idx=(span-1)-i,d=tf_g(s,6160+idx) in
  tf_g(s,1040+idx)!=1 || d==0 ? s :
  d==-1 ? tf_set2(s,7184+idx,tf_g(s,10),10,idx) :
  let slot=8208+(d-2) in
  tf_set2(s,7184+idx,tf_g(s,slot),slot,idx);
fn tp_sh_push(s:ints,kind:int,arg:int) -> ints
ensures ints_len(result)==ints_len(s)
= let sp=tf_g(s,9) in
  tf_g(s,0)!=1 || sp<0 || sp>=740 ? tf_bad(s) :
  tf_set2(s,10256+sp,4*arg+kind,9,sp+1);
fn tp_sh_push_opt(s:ints,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= idx<0 ? s : tp_sh_push(s,0,idx);
fn tp_sh_push_arm(s:ints,idx:int,arm:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_sh_push_opt(s,tf_g(s,8208+2*idx+arm));
fn tp_sh_push_nxt(s:ints,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_sh_push_opt(s,tf_g(s,7184+idx));
fn tp_sh_br_push(s:ints,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_sh_push_arm(tp_sh_push(tp_sh_push(tp_sh_push_arm(tp_sh_push(tp_sh_push_nxt(s,idx),3,idx),idx,1),2,idx),1,idx),idx,0);
fn tp_sh_emit_br(s:ints,g:ints,lo:int,np:int,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+idx,a=tf_n(g,id,6),sa=np+tf_g(s,16+(a-lo)),l=tf_g(s,4)+1,z=l+1 in
  tp_sh_br_push(tf_tok(tf_t1(tf_set2(s,4,z,6160+idx,l),32,sa),4,0,0,l),idx);
fn tp_sh_arm_end(s:ints,g:ints,lo:int,np:int,idx:int,arm:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+idx,k=tf_n(g,id,0),l=tf_g(s,6160+idx),z=l+1,sid=np+tf_g(s,16+idx) in
  arm==0 ?
    tf_tok(k==20 ? tf_t1(tf_t1(s,65,1),33,sid) : tp_le_copy(s,g,lo,np,tf_n(g,id,7),id),5,0,0,z) :
    tf_label_now(k==19 ? tf_t1(tf_t0(s,65),33,sid) : tp_le_copy(s,g,lo,np,tf_n(g,id,k==5?8:7),id),z);
fn tp_sh_emit_node(s:ints,g:ints,lo:int,np:int,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+idx,k=tf_n(g,id,0),slot=np+tf_g(s,16+idx) in
  tp_is_br(k)==1 ? tp_sh_emit_br(s,g,lo,np,idx) :
  tp_sh_push_nxt(tp_row_st(tp_op(s,g,id,np),tf_n(g,id,1),slot),idx);
fn tp_sh_exec(s:ints,g:ints,lo:int,np:int,kind:int,arg:int) -> ints
ensures ints_len(result)==ints_len(s)
= kind==0 ? tp_sh_emit_node(s,g,lo,np,arg) :
  kind==1 ? tp_sh_arm_end(s,g,lo,np,arg,0) :
  kind==2 ? tf_label_now(s,tf_g(s,6160+arg)) :
  kind==3 ? tp_sh_arm_end(s,g,lo,np,arg,1) :
  tf_bad(s);
fn tp_sh_step(s:ints,i:int,g:ints,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let sp=tf_g(s,9) in
  tf_g(s,0)!=1 || sp<=0 ? s :
  let fr=tf_g(s,10256+(sp-1)) in
  tp_sh_exec(ints_set(s,9,sp-1),g,lo,np,fr%4,fr/4);
fn tp_shbr_end(s1:ints,g:ints,root:int,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s1)
= tf_g(s1,9)!=0 ? tf_bad(s1) : tp_ld_root(s1,g,root,np+tf_g(s1,16+(root-lo)));
fn tp_shbr_run(s1:ints,g:ints,root:int,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s1)
= tp_shbr_end(iterate(tp_sh_step,5120,tp_sh_push_opt(ints_set(s1,9,0),tf_g(s1,10)),g,lo,np),g,root,lo,np);
fn tp_shbr_root(s:ints,g:ints,root:int,lo:int,span:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_shbr_run(iterate(tp_sh_link_one,span,ints_set(iterate(tp_sh_clr_h,2*span,iterate(tp_sh_dom_one,span,ints_set(iterate(tp_em_clr,span,s),6160+(root-lo),-1),g,lo,root)),10,-1),span),g,root,lo,np);
fn tp_root_pick(s:ints,g:ints,root:int,lo:int,span:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= iterate(tp_is_sh_br,span,0,g,lo,s)==0 ? tp_lazy_root(s,g,root,lo,span,np) :
  tp_shbr_root(s,g,root,lo,span,np);
fn tp_root(s:ints,g:ints,root:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=tf_g(s,6),span=root-lo+1 in
  iterate(tp_has_br_s,span,0,g,lo,s)==1 ? tp_root_pick(iterate(tp_uc_row,span,iterate(tp_bm_clr,span,s),g,lo),g,root,lo,span,np) :
  tp_ld_root(iterate(tp_row,span,s,g,lo),g,root,np+tf_g(s,16+(root-lo)));
fn tp_assign_if(s:ints,span:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= tf_g(s,5)==1 ? iterate(tp_assign,span,s,g) : s;
fn tf_prologue(s:ints,g:ints,f:int,np:int,cnt:int,pub:bool) -> ints ensures ints_len(result)==ints_len(s) =
 pub ? tf_public_normalize(tf_gate_b(tf_tok(s,307,np,cnt,0),f,g,tf_g(g,5),tf_g(g,6),tf_g(g,7),tf_reg_sz(g,3),tf_reg_sz(g,4),tf_reg_sz(g,5),tf_reg_sz(g,6),tf_reg_sz(g,7),tf_g(g,8)),g,f,np) : tf_tok(s,302,np,cnt,0);

fn tf_tick_blk(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= tf_g(s,0)!=1 || tf_g(s,1)==0 ? s : iterate(tf_tick,64,s,g);
fn tf_body(s:ints,g:ints,f:int,root:int,np:int,pub:bool,own:bool,forced:bool) -> ints ensures ints_len(result)==ints_len(s) =
 let ok=tf_g(s,5)==1,cnt=tf_g(s,7) in
 (forced && !ok ? tf_bad(s) :
 tf_done((forced || (!own && ok && np+cnt<=1024)) ? tp_root(tf_prologue(s,g,f,np,cnt,pub),g,root,np) : iterate(tf_tick_blk,2048,tf_node(tf_prologue(s,g,f,np,20,pub),root),g),own,tf_f(g,f,3)==5,f));
fn tf_prep(s:ints,g:ints,f:int,root:int,np:int,pub:bool,own:bool,forced:bool) -> ints
ensures ints_len(result)==ints_len(s)
= own && !forced ? tf_body(s,g,f,root,np,pub,own,forced) :
  let lo=root>1024 ? root-1023 : 1,span=root-lo+1 in
  tf_body(tp_assign_if(iterate(tp_mark,span,tf_set2(tf_set2(iterate(tp_clr,span,s),5,1,6,lo),7,0,1040+(root-lo),1),g,root),span,g),g,f,root,np,pub,own,forced);
fn tf_function_go(s:ints,g:ints,f:int,root:int,np:int,pub:bool,own:bool,forced:bool) -> ints
ensures ints_len(result)==ints_len(s)
= tf_g(s,0)!=1 ? s :
  root<1 || np<1 || np>24 || forced && (np!=1 || own || root>512) ? ints_set(tf_label_now(ints_set(s,3,f),f),0,0) :
  tf_prep(tf_label_now(ints_set(s,3,f),f),g,f,root,np,pub,own,forced);

fn tf_function(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let f=i+1 in
  tf_function_go(s,g,f,tf_f(g,f,1),tf_np(g,f),f==tf_g(g,3),tf_f(g,f,3)==3,f==tf_g(g,4));
fn tf_fix_b(s:ints,p:int,op:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = (op==0 || op==40 || op==54 || op==303) ?
     ints_set(op>=4 && op<=5 || op>=12 && op<=13 || op==303 ? ints_set(s,p+3,tf_g(s,1011008+c)) : s,p+2,tf_g(s,1011008+b)) :
   (op>=4 && op<=5 || op>=12 && op<=13) ?
     ints_set(s,p+3,tf_g(s,1011008+c)) : s;
fn tf_fix(s:ints,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=(11008+5*i) in tf_fix_b(s,p,tf_g(s,p),tf_g(s,p+2),tf_g(s,p+3));
fn tf_finish(s:ints,entry:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let count=tf_g(s,2),start=tf_g(s,(1011008+entry)) in
   tf_g(s,0)!=1 || count<1 || start<0 || start>=count ? s :
   tf_set2(tf_set2(iterate(tf_fix,count,s),11004,91001,11005,count),11006,start,11007,n);
fn gs_lower_owned_layout_source(s:ints,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let n=tf_g(g,1),f=tf_g(g,2),e=tf_g(g,3) in
   ints_len(s)!=1048576 || tf_g(g,0)!=61101 || n<1 || n>28500 || f<1 || f>1024 || e!=f ||
   ints_len(g)!=760000 || 9+26*n+44*f>ints_len(g) ? s :
   tf_finish(iterate(tf_function,f,iterate(tf_idx_fn_step,f,iterate(tf_clr_fn,4096,ints_set(tf_s5(s,0,1,0,0,0,1000),8,iterate(tf_dyn_s,n,0,g))),g),g),e,f);
