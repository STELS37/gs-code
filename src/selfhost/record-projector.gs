// Canonical typed record frontend for the selected linear owner grammar.
// s[0..]: status, job depth, code count, function ordinal, new labels.
// jobs [7900,10970); label -> row index [1200,7200); tp_mark [7300,7812); typed record ops at 11008.
/// Computes typed-record frontend n.
fn tf_n(g:ints,id:int,k:int) -> int = id<1 || id>ints_get(g, 1, 0) ? 0 : ints_get(g, 9+26*(id-1)+k, 0);
/// Computes typed-record frontend f.
fn tf_f(g:ints,id:int,k:int) -> int = id<1 || id>ints_get(g, 2, 0) ? 0 : ints_get(g, 9+26*ints_get(g, 1, 0)+44*(id-1)+k, 0);
/// Computes typed-record frontend qualifier tag.
fn tf_qt(g:ints,f:int,p:int) -> int = tf_f(g,f,24+p);
/// Runs iteration for typed-record frontend param record set.
fn tf_pr_s(a:int,i:int,g:ints,f:int) -> int = (tf_f(g,f,24+(i))==3 || tf_f(g,f,24+(i))==5) ? a+1 : a;
/// Runs iteration for typed-record frontend return record set.
fn tf_rr_s(a:int,i:int,g:ints,f:int) -> int = tf_f(g,f,24+(i))==3 ? a+1 : a;
/// Runs iteration for typed-record frontend return record.
fn tf_rr(g:ints,f:int,j:int) -> int = iterate(tf_rr_s,j,0,g,f);
/// Runs iteration for typed-record frontend param record.
fn tf_pr(g:ints,f:int,j:int) -> int = j+iterate(tf_pr_s,j,0,g,f);
/// Runs iteration for typed-record frontend parameter count.
fn tf_np(g:ints,id:int) -> int = tf_pr(g,id,tf_f(g,id,2));
/// Runs iteration for typed-record frontend function argument set.
fn tf_farg_s(old:int,k:int,g:ints,f:int,name:int) -> int = old>=0 ? old : tf_f(g,f,k+4)==name ? k : -1;
/// Runs iteration for typed-record frontend function argument.
fn tf_farg(g:ints,f:int,name:int) -> int = iterate(tf_farg_s,tf_f(g,f,2),-1,g,f,name);
/// Computes typed-record frontend slot.
fn tf_slot(g:ints,f:int,name:int) -> int =
 let j=tf_farg(g,f,name) in j<0 ? -1 : tf_pr(g,f,j);
/// Computes typed-record frontend region.
fn tf_region(g:ints,f:int,id:int) -> int =
 let j=tf_farg(g,f,tf_n(g,id,2)) in j<0 || tf_n(g,id,0)!=1 || tf_n(g,id,1)!=3 ||
 tf_f(g,f,24+(j))!=3 ? -1 : tf_pr(g,f,j);
/// Computes typed-record frontend find.
fn tf_find(old:int,i:int,g:ints,name:int) -> int =
  tf_f(g,i+1,0)==name ? (old==0 ? i+1 : -1) : old;
/// Computes typed-record projection byte 0.
fn tp_b0(s:ints) -> int = ints_len(s)==4194304 ? 1070000 : 912000;
/// Computes typed-record projection byte 1.
fn tp_b1(s:ints) -> int = ints_len(s)==4194304 ? 1080000 : 914048;
/// Computes typed-record projection byte 2.
fn tp_b2(s:ints) -> int = ints_len(s)==4194304 ? 1090000 : 916096;
/// Computes typed-record projection byte 3.
fn tp_b3(s:ints) -> int = ints_len(s)==4194304 ? 1100000 : 918144;
/// Computes typed-record projection byte 4.
fn tp_b4(s:ints) -> int = ints_len(s)==4194304 ? 1110000 : 920192;
/// Computes typed-record projection byte 5.
fn tp_b5(s:ints) -> int = ints_len(s)==4194304 ? 1130000 : 980000;
/// Computes typed-record projection stk.
fn tp_stk(s:ints) -> int = ints_len(s)==4194304 ? 1160000 : 10256;
/// Computes typed-record projection wc.
fn tp_wc(s:ints) -> int = ints_len(s)==4194304 ? 8192 : 2048;
/// Computes typed-record projection pk.
fn tp_pk(s:ints) -> int = ints_len(s)==4194304 ? 32768 : 4096;
/// Updates state for typed-record projection fill.
fn tp_fill(s:ints,i:int,b:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(s,b+i,v);
/// Updates state for typed-record frontend index function step.
fn tf_idx_fn_step(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let nm=tf_f(g,i+1,0),b=ints_len(s)==4194304 ? 1048576 : 2064,c=ints_len(s)==4194304 ? 16384 : 4096 in nm>=0 && nm<c ? ints_set(s,b+nm,ints_get(s, b+nm, 0)==0 ? i+1 : -1) : s;
/// Runs iteration for typed-record frontend find function.
fn tf_find_fn(s:ints,g:ints,name:int) -> int =
  let b=ints_len(s)==4194304 ? 1048576 : 2064,c=ints_len(s)==4194304 ? 16384 : 4096 in name>=0 && name<c ? ints_get(s, b+name, 0) : iterate(tf_find,ints_get(g, 2, 0),0,g,name);
/// Computes typed-record frontend dynamic set.
fn tf_dyn_s(old:int,i:int,g:ints) -> int =
 let op=tf_n(g,i+1,0) in old==1 || op==46 || (op==42 && tf_n(g,i+1,12)==1) ? 1 : 0;
/// Updates state for typed-record frontend label now.
fn tf_label_now(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = id<1 || id>53000 ? ints_set(s, 0, 0) : ints_set(s,(985000+id),ints_get(s, 2, 0));
/// Computes updated state for typed-record frontend token.
fn tf_tok(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let i=ints_get(s, 2, 0),p=(11008+5*i),f=ints_get(s, 3, 0) in
   i<0 || i>=180000 || f<1 || f>(ints_len(s)==4194304?8192:ints_len(s)==2097152?4095:2048) ? ints_set(s, 0, 0) :
   ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,p,op),p+1,a),p+2,b),p+3,c),p+4,f-1),2,i+1);

/// Computes updated state for typed-record frontend t0.
fn tf_t0(s:ints,op:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(s,op,0,0,0);
/// Computes updated state for typed-record frontend t1.
fn tf_t1(s:ints,op:int,a:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(s,op,a,0,0);

/// Updates state for typed-record frontend job.
fn tf_job(s:ints,k:int,a:int,b:int,c:int,d:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let z=ints_get(s, 1, 0),p=925000+5*z in z<0 || z>=8192 ? ints_set(s, 0, 0) :
   ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,p,k),p+1,a),p+2,b),p+3,c),p+4,d),1,z+1);
/// Updates state for typed-record frontend node.
fn tf_node(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = id<1 ? ints_set(s, 0, 0) : tf_job(s,1,id,0,0,0);
/// Computes updated state for typed-record frontend write.
fn tf_put(s:ints,op:int,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_job(s,2,op,a,b,c);
/// Computes updated state for typed-record frontend p0.
fn tf_p0(s:ints,op:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_put(s,op,0,0,0);
/// Computes updated state for typed-record frontend p1.
fn tf_p1(s:ints,op:int,a:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_put(s,op,a,0,0);
/// Computes updated state for typed-record frontend tag.
fn tf_tag(s:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_job(s,3,id,0,0,0);
/// Computes updated state for typed-record frontend bv.
fn tf_bv(q:ints,op:int,b:int,c:int) -> ints ensures ints_len(result)==ints_len(q) = op==19 ? tf_put(q,65,0,0,0) : op==20 ? tf_node(q,b) : tf_node(q,c);
/// Computes updated state for typed-record frontend by.
fn tf_by(w:ints,op:int,b:int) -> ints ensures ints_len(result)==ints_len(w) = op==19 ? tf_node(w,b) : op==20 ? tf_p1(w,65,1) : tf_node(w,b);

/// Computes updated state for typed-record frontend ld2.
fn tf_ld2(s:ints,a:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,32,a),32,a+1);
/// Computes updated state for typed-record frontend st2.
fn tf_st2(s:ints,a:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,33,a+1),33,a);
/// Computes updated state for typed-record frontend mv.
fn tf_mv(s:ints,a:int,b:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,32,a),33,b);
/// Computes updated state for typed-record frontend l66.
fn tf_l66(s:ints,a:int,v:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t1(tf_t1(s,32,a),66,v);
/// Updates state for typed-record frontend variable continue.
fn tf_var_go(s:ints,t:int,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = i<0 ? ints_set(s, 0, 0) : t==3 ? s : t==5 ? tf_ld2(s,i) : tf_t1(s,32,i);

/// Computes updated state for typed-record frontend variable.
fn tf_var(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_var_go(s,tf_n(g,id,1),tf_slot(g,ints_get(s, 3, 0),tf_n(g,id,2)));
/// Computes updated state for typed-record frontend literal.
fn tf_lit(s:ints,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let v=tf_n(g,id,3),t=tf_n(g,id,1) in
   t==2 ? tf_t1(s,65,v) : t==1 ? tf_tok(s,66,v,tf_n(g,id,6),0) : t==5 ? tf_t1(tf_t1(s,27,v),66,tf_n(g,id,6)) : ints_set(s, 0, 0);

/// Computes updated state for typed-record frontend safe addr.
fn tf_safe_addr(s:ints,k:int,r:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_tok(tf_tok(tf_tok(tf_l66(s,k,4),126,0,0,0),32,r+1,0,0),124,0,0,0),167,0,0,0);
/// Updates state for typed-record frontend store tail byte.
fn tf_store_tail_b(s:ints,k:int,v:int,l:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_label_now(tf_st3(tf_safe_addr(tf_tok(tf_t0(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(ints_set(s,4,l),33,v,0,0),33,k,0,0),32,k,0,0),32,0,0,0),84,0,0,0),4,0,0,l),32,v,0,0),66,-2147483648,-1,0),83,0,0,0),32,v,0,0),66,2147483647,0,0),85,0,0,0),114),13,0,0,trap),k,0),v,trap),l);

/// Updates state for typed-record frontend call arg continue.
fn tf_call_arg_go(s:ints,g:ints,j:int,id:int,p:int,ty:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ty!=tf_n(g,id,1) ? ints_set(s, 0, 0) : ty!=3 ? tf_node(s,id) :
   p>=0 ? tf_p1(tf_p1(s,32,p+1),32,p) :
   ty==3 && j==0 && tf_f(g,ints_get(s, 3, 0),3)==3 ? tf_p0(tf_p1(s,32,1),32) : ints_set(s, 0, 0);

/// Computes updated state for typed-record frontend call arg.
fn tf_call_arg(s:ints,i:int,g:ints,node:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let callee=ints_get(s,1040090,0),j=n-1-i,id=tf_n(g,node,6+j) in
   tf_call_arg_go(s,g,j,id,tf_region(g,ints_get(s, 3, 0),id),tf_f(g,callee,24+(j)));
/// Computes updated state for typed-record frontend apply continue.
fn tf_apply_go(s:ints,g:ints,id:int,f:int,r:int) -> ints ensures ints_len(result)==ints_len(s) =
let n=ints_get(s,1040000,0),np=ints_get(s,1040001,0),a=ints_get(s,1040002,0),
 fnm=ints_get(s, 3, 0),ft=tf_f(g,fnm,3),ra=tf_region(g,fnm,a),
 seed=tf_f(g,f,24+(0))==3 && ft==3 && ra<0,
 noreg=ints_get(g, 4, 0)==-1 && ft==3 && tf_f(g,f,24+(0))!=3 in
f<1 || f>=fnm || r!=tf_n(g,id,1) || n!=tf_f(g,f,2) || n<1 || n>20 || np<1 || np>24 || r==3 && !seed && !noreg && ra!=0 ? ints_set(s, 0, 0) :
iterate(tf_call_arg,n,ints_set((let c=tf_put(r==3?tf_put(s,26,0,0,0):(r==5?tf_put(s,22,0,0,0):s),303,np,320+fnm,f) in seed?tf_node(c,a):c),1040090,f),g,id,n);


/// Computes updated state for typed-record frontend count gate.
fn tf_count_gate(s:ints,k:int,t:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_t0(tf_l66(s,k,1073741824),86),13,0,0,t);
/// Computes updated state for typed-record frontend spill capture.
fn tf_spill_capture(s:ints,i:int,g:ints,node:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let k=ints_get(s,1040092,0),j=n-1-i,ty=tf_n(g,tf_n(g,node,8+j),1) in
   ty==3 ? s : ty==5 ? tf_st2(s,k+2+2*j) : tf_t1(s,33,k+2+2*j);
/// Updates state for typed-record frontend load capacity continue.
fn tf_load_cap_go(s:ints,i:int,k:int,ty:int,p:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ty==3 ? (p<0 ? ints_set(s, 0, 0) : tf_ld2(s,p)) :
     ty==5 ? tf_ld2(s,k+2+2*i) : tf_t1(s,32,k+2+2*i);

/// Computes updated state for typed-record frontend load capture.
fn tf_load_capture(s:ints,i:int,g:ints,node:int,k:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let f=ints_get(s,1040091,0),id=tf_n(g,node,8+i) in
   tf_load_cap_go(s,i,k,tf_n(g,id,1),tf_region(g,f,id));
/// Updates state for typed-record frontend stage capacity.
fn tf_stage_cap(s:ints,i:int,g:ints,node:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let d=ints_get(s,1040003,0),step=ints_get(s,1040004,0),j=n-1-i,id=tf_n(g,node,8+j) in (let __i145_5=tf_n(g,id,1) in __i145_5!=tf_f(g,step,24+(j+d)) ? ints_set(s, 0, 0) : __i145_5==3 ? s : tf_node(s,id));
/// Computes updated state for typed-record frontend iter save.
fn tf_iter_save(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? s : f5 ? tf_st2(s,acc) : tf_t1(s,33,acc);
/// Computes updated state for typed-record frontend iter pop.
fn tf_iter_pop(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? tf_t0(s,26) : f5 ? tf_st2(tf_t0(s,22),acc) : tf_t1(s,33,acc);
/// Computes updated state for typed-record frontend iter load.
fn tf_iter_load(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? tf_t1(tf_t0(s,32),32,1) : f5 ? tf_ld2(s,acc) : tf_t1(s,32,acc);
/// Computes updated state for typed-record frontend iter done.
fn tf_iter_done(s:ints,owned:bool,f5:bool,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = owned ? s : f5 ? tf_ld2(s,acc) : tf_t1(s,32,acc);
/// Computes updated state for typed-record frontend ld4.
fn tf_ld4(s:ints) -> ints
ensures ints_len(result)==ints_len(s)
= tf_tok(tf_tok(tf_tok(tf_tok(s,32,0,0,0),66,4,0,0),126,0,0,0),167,0,0,0);

/// Computes updated state for typed-record frontend ld4 p.
fn tf_ld4_p(s:ints) -> ints
ensures ints_len(result)==ints_len(s)
= tf_put(tf_put(tf_put(tf_put(s,167,0,0,0),126,0,0,0),66,4,0,0),32,0,0,0);
/// Computes updated state for typed-record frontend st3.
fn tf_st3(s:ints,v:int,trap:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_tok(tf_t0(tf_t1(s,32,v),167),54,0,trap,0);
/// Computes updated state for typed-record frontend header index.
fn tf_hdr_idx(s:ints,trap:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_ld4_p(tf_put(tf_put(s,172,0,0,0),40,0,trap,0));
/// Computes updated state for typed-record frontend loop header.
fn tf_loop_hdr(c:ints,q:int,k:int,z:int) -> ints
ensures ints_len(result)==ints_len(c)
= tf_tok(tf_tok(tf_tok(tf_tok(c,32,q,0,0),32,k,0,0),89,0,0,0),13,0,0,z);
/// Computes updated state for typed-record frontend loop inc.
fn tf_loop_inc(w:ints,q:int,l:int,z:int) -> ints
ensures ints_len(result)==ints_len(w)
= tf_label_now(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(w,32,q,0,0),66,1,0,0),124,0,0,0),33,q,0,0),12,0,0,l),z);
/// Computes updated state for typed-record frontend iter z.
fn tf_iter_z(b0:ints,g:ints,fnm:int,node:int,owned:bool,trap:int) -> ints
 ensures ints_len(result)==ints_len(b0)
 = owned && tf_f(g,fnm,3)==3 && tf_n(g,tf_n(g,node,7),0)==42 && tf_n(g,tf_n(g,node,7),3)==0 ?
     tf_tok(tf_t0(tf_t0(tf_ld4(b0),66),167),54,0,trap,0) : b0;
/// Computes typed-record frontend il opcode.
fn tf_il_op(op:int) -> int =
  op>=9 && op<=11 ? op+115 : op==22 ? 130 : op>=23 && op<=24 ? op+110 : op>=32 && op<=34 ? op+95 : op>=48 && op<=52 ? op+87 : 0;
/// Computes typed-record frontend il slot.
fn tf_il_slot(j:int,k:int,q:int,acc:int) -> int =
  j==0 ? acc : j==1 ? q : k+2+2*(j-2);
/// Returns whether typed-record frontend il ok0.
fn tf_il_ok0(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1) in
  (op==1 && ty==1 && tf_farg(g,f,tf_n(g,id,2))>=0) || (op==2 && ty==1);
/// Computes updated state for typed-record frontend il e0.
fn tf_il_e0(s:ints,g:ints,f:int,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),k=ints_get(s,1040005,0),q=ints_get(s,1040006,0),acc=ints_get(s,1040007,0) in
   op==1 ? tf_t1(s,32,tf_il_slot(tf_farg(g,f,tf_n(g,id,2)),k,q,acc)) :
   tf_tok(s,66,tf_n(g,id,3),tf_n(g,id,6),0);
/// Returns whether typed-record frontend il ok1.
fn tf_il_ok1(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_il_ok0(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_il_ok0(g,f,a) && tf_il_ok0(g,f,b));
/// Computes updated state for typed-record frontend il e1.
fn tf_il_e1(s:ints,g:ints,f:int,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),a=tf_n(g,id,6),b=tf_n(g,id,7),iop=tf_il_op(op) in
   iop==0 ? tf_il_e0(s,g,f,id) :
   tf_t0(tf_il_e0(tf_il_e0(s,g,f,a),g,f,b),iop);
/// Returns whether typed-record frontend il ok2.
fn tf_il_ok2(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_il_ok1(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_il_ok1(g,f,a) && tf_il_ok1(g,f,b));
/// Computes updated state for typed-record frontend il e2.
fn tf_il_e2(s:ints,g:ints,f:int,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),a=tf_n(g,id,6),b=tf_n(g,id,7),iop=tf_il_op(op) in
   iop==0 ? tf_il_e0(s,g,f,id) :
   tf_t0(tf_il_e1(tf_il_e1(s,g,f,a),g,f,b),iop);
/// Returns whether typed-record frontend il ok3.
fn tf_il_ok3(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_il_ok2(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_il_ok2(g,f,a) && tf_il_ok2(g,f,b));
/// Computes updated state for typed-record frontend il e3.
fn tf_il_e3(s:ints,g:ints,f:int,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),a=tf_n(g,id,6),b=tf_n(g,id,7),iop=tf_il_op(op) in
   iop==0 ? tf_il_e0(s,g,f,id) :
   tf_t0(tf_il_e2(tf_il_e2(s,g,f,a),g,f,b),iop);
/// Returns whether typed-record frontend il ok4.
fn tf_il_ok4(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_il_ok3(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_il_ok3(g,f,a) && tf_il_ok3(g,f,b));
/// Computes updated state for typed-record frontend il e4.
fn tf_il_e4(s:ints,g:ints,f:int,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),a=tf_n(g,id,6),b=tf_n(g,id,7),iop=tf_il_op(op) in
   iop==0 ? tf_il_e0(s,g,f,id) :
   tf_t0(tf_il_e3(tf_il_e3(s,g,f,a),g,f,b),iop);
/// Returns whether typed-record frontend il ok5.
fn tf_il_ok5(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_il_ok4(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_il_ok4(g,f,a) && tf_il_ok4(g,f,b));
/// Computes updated state for typed-record frontend il e5.
fn tf_il_e5(s:ints,g:ints,f:int,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let op=tf_n(g,id,0),a=tf_n(g,id,6),b=tf_n(g,id,7),iop=tf_il_op(op) in
   iop==0 ? tf_il_e0(s,g,f,id) :
   tf_t0(tf_il_e4(tf_il_e4(s,g,f,a),g,f,b),iop);
/// Returns whether typed-record frontend iter can inline.
fn tf_iter_can_inline(g:ints,f:int,count:int,owned:bool,f5:bool) -> bool =
  !owned && !f5 && tf_f(g,f,3)==1 && tf_f(g,f,2)==count+2 && count>=0 && count<=2 && tf_il_ok5(g,f,tf_f(g,f,1));
/// Computes typed-record frontend ee compare token.
fn tf_ee_cmp_tok(op:int) -> int =
  op==13 ? 81 : op==14 ? 82 : op==15 ? 83 : op==16 ? 87 : op==17 ? 85 : op==18 ? 89 : 0;
/// Computes typed-record frontend ee flip opcode.
fn tf_ee_flip_op(op:int) -> int =
  op==13 ? 13 : op==14 ? 14 : op==15 ? 17 : op==16 ? 18 : op==17 ? 15 : op==18 ? 16 : 0;
/// Computes typed-record frontend ee inv opcode.
fn tf_ee_inv_op(op:int) -> int =
  op==13 ? 14 : op==14 ? 13 : op==15 ? 18 : op==16 ? 17 : op==17 ? 16 : op==18 ? 15 : 0;
/// Returns whether typed-record frontend ee is variable nm.
fn tf_ee_is_var_nm(g:ints,f:int,id:int,nm:int) -> bool =
  tf_n(g,id,0)==1 && tf_n(g,id,1)==1 && (nm<0 ? tf_farg(g,f,tf_n(g,id,2))==0 : tf_n(g,id,2)==nm);
/// Returns whether typed-record frontend ee is acc.
fn tf_ee_is_acc(g:ints,f:int,id:int) -> bool =
  tf_ee_is_var_nm(g,f,id,-1);
/// Returns whether typed-record frontend ee is noop.
fn tf_ee_is_noop(g:ints,f:int,arm:int,cop:int,lit:int) -> bool =
  tf_ee_is_acc(g,f,arm) || (cop==13 && tf_n(g,arm,0)==2 && tf_n(g,arm,1)==1 && tf_n(g,arm,3)==lit && tf_n(g,arm,6)==0);
/// Returns whether typed-record frontend ee ok0.
fn tf_ee_ok0(g:ints,f:int,id:int) -> bool =
  tf_ee_is_acc(g,f,id) || (tf_n(g,id,0)==2 && tf_n(g,id,1)==1);
/// Computes updated state for typed-record frontend ee e0.
fn tf_ee_e0(s:ints,g:ints,f:int,id:int,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_n(g,id,0)==1 ? tf_t1(s,32,acc) : tf_tok(s,66,tf_n(g,id,3),tf_n(g,id,6),0);
/// Returns whether typed-record frontend ee ok1.
fn tf_ee_ok1(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_ee_ok0(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_ee_ok0(g,f,a) && tf_ee_ok0(g,f,b));
/// Computes updated state for typed-record frontend ee e1.
fn tf_ee_e1(s:ints,g:ints,f:int,id:int,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let iop=tf_il_op(tf_n(g,id,0)),a=tf_n(g,id,6),b=tf_n(g,id,7) in
   iop==0 ? tf_ee_e0(s,g,f,id,acc) : tf_t0(tf_ee_e0(tf_ee_e0(s,g,f,a,acc),g,f,b,acc),iop);
/// Returns whether typed-record frontend ee ok2.
fn tf_ee_ok2(g:ints,f:int,id:int) -> bool =
  let op=tf_n(g,id,0),ty=tf_n(g,id,1),n=tf_n(g,id,5),a=tf_n(g,id,6),b=tf_n(g,id,7) in
  tf_ee_ok1(g,f,id) || (ty==1 && n==2 && tf_il_op(op)!=0 && tf_ee_ok1(g,f,a) && tf_ee_ok1(g,f,b));
/// Computes updated state for typed-record frontend ee e2.
fn tf_ee_e2(s:ints,g:ints,f:int,id:int,acc:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let iop=tf_il_op(tf_n(g,id,0)),a=tf_n(g,id,6),b=tf_n(g,id,7) in
   iop==0 ? tf_ee_e0(s,g,f,id,acc) : tf_t0(tf_ee_e1(tf_ee_e1(s,g,f,a,acc),g,f,b,acc),iop);
/// Computes updated state for typed-record frontend ee emit body.
fn tf_ee_emit_body(s:ints,g:ints,f:int,body:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let nm=ints_get(s,1040008,0),rhs=ints_get(s,1040009,0),acc=ints_get(s,1040010,0),z=ints_get(s,1040011,0) in
   tf_n(g,body,0)!=5 ? s :
   let c=tf_n(g,body,6),th=tf_n(g,body,7),el=tf_n(g,body,8),
       cop0=tf_n(g,c,0),cn=tf_n(g,c,5),a=tf_n(g,c,6),b=tf_n(g,c,7) in
   cn!=2 || tf_ee_cmp_tok(cop0)==0 ? s :
   let al=(tf_ee_is_var_nm(g,f,a,nm) && tf_n(g,b,0)==2 && tf_n(g,b,1)==1),
       la=(tf_ee_is_var_nm(g,f,b,nm) && tf_n(g,a,0)==2 && tf_n(g,a,1)==1) in
   !(al || la) ? s :
   let lit=al ? b : a,
       cop=al ? cop0 : tf_ee_flip_op(cop0),
       lv=tf_n(g,lit,3),lh=tf_n(g,lit,6),
       th_no=(nm<0 ? (tf_ee_is_noop(g,f,th,cop,lv) && (lh==0 || tf_ee_is_acc(g,f,th))) : tf_ee_is_acc(g,f,th)),
       el_no=(!th_no && (nm<0 ? (tf_ee_is_noop(g,f,el,tf_ee_inv_op(cop),lv) && (lh==0 || tf_ee_is_acc(g,f,el))) : tf_ee_is_acc(g,f,el))),
       btok=th_no ? tf_ee_cmp_tok(cop) : el_no ? tf_ee_cmp_tok(tf_ee_inv_op(cop)) : 0 in
   btok==0 ? s :
   nm<0 ? tf_tok(tf_tok(tf_tok(tf_tok(s,32,acc,0,0),66,lv,lh,0),btok,0,0,0),13,0,0,z) :
   tf_tok(tf_t0(tf_tok(tf_ee_e2(s,g,f,rhs,acc),66,lv,lh,0),btok),13,0,0,z);
/// Computes updated state for typed-record frontend iter ee guard.
fn tf_iter_ee_guard(s:ints,g:ints,f:int,owned:bool,f5:bool) -> ints
 ensures ints_len(result)==ints_len(s)
 = let acc=ints_get(s,1040012,0),z=ints_get(s,1040013,0) in
   owned || f5 || tf_f(g,f,3)!=1 ? s :
   let b=tf_f(g,f,1) in
   tf_n(g,b,0)==5 ? tf_ee_emit_body(ints_set(ints_set(ints_set(ints_set(s,1040008,-1),1040009,0),1040010,acc),1040011,z),g,f,b) :
   tf_n(g,b,0)==7 && tf_n(g,tf_n(g,b,6),0)==1 && tf_n(g,tf_n(g,b,6),1)==1 && tf_ee_ok2(g,f,tf_n(g,b,7)) ?
     tf_ee_emit_body(ints_set(ints_set(ints_set(ints_set(s,1040008,tf_n(g,tf_n(g,b,6),2)),1040009,tf_n(g,b,7)),1040010,acc),1040011,z),g,f,tf_n(g,b,8)) : s;
/// Computes updated state for typed-record frontend iter tail2.
fn tf_iter_tail2(s:ints,g:ints,f:int,node:int,fnm:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let count=ints_get(s,1040014,0),np=ints_get(s,1040015,0),owned=ints_get(s,1040016,0)!=0,f5=ints_get(s,1040017,0)!=0,
       k=ints_get(s,1040018,0),q=ints_get(s,1040019,0),acc=ints_get(s,1040020,0),l=ints_get(s,1040021,0),z=ints_get(s,1040022,0),trap=ints_get(s,1040023,0) in
   tf_iter_can_inline(g,f,count,owned,f5) ?
   tf_iter_done(tf_loop_inc(tf_t1(tf_il_e5(ints_set(ints_set(ints_set(tf_iter_ee_guard(ints_set(ints_set(tf_loop_hdr(s,q,k,z),1040012,acc),1040013,z),g,f,owned,f5),1040005,k),1040006,q),1040007,acc),g,f,tf_f(g,f,1)),33,acc),q,l,z),owned,f5,acc) :
   tf_iter_done(tf_loop_inc(tf_iter_pop(tf_tok(iterate(tf_load_capture,count,ints_set(tf_t1(tf_iter_load(tf_iter_ee_guard(ints_set(ints_set(tf_loop_hdr(s,q,k,z),1040012,acc),1040013,z),g,f,owned,f5),owned,f5,acc),32,q),1040091,fnm),g,node,k),303,np,trap,f),owned,f5,acc),q,l,z),owned,f5,acc);



/// Computes updated state for typed-record frontend fe addr.
fn tf_fe_addr(d:ints,use_scr:bool,q:int,sr:int,soff:int,trap:int) -> ints ensures ints_len(result)==ints_len(d) = use_scr ? tf_t0(tf_t0(tf_tok(tf_tok(tf_tok(tf_tok(d,32,q,0,0),66,4,0,0),126,0,0,0),32,soff,0,0),124),167) : tf_safe_addr(tf_tok(tf_tok(tf_tok(tf_tok(d,32,q,0,0),32,sr,0,0),84,0,0,0),4,0,0,trap),q,sr);
/// Computes updated state for typed-record frontend fe end.
fn tf_fe_end(el0:ints,use_scr:bool,elem:int,z:int) -> ints ensures ints_len(result)==ints_len(el0) = use_scr ? tf_tok(tf_tok(tf_tok(tf_tok(el0,32,elem,0,0),66,0,0,0),81,0,0,0),13,0,0,z) : el0;

/// Computes updated state for typed-record frontend fold end.
fn tf_fold_end(h0:ints,use_scr:bool,dep:int,q:int) -> ints
ensures ints_len(result)==ints_len(h0)
= let lpz=ints_get(h0,1040025,0),zpz=ints_get(h0,1040026,0),trap=ints_get(h0,1040027,0) in
  use_scr ? (tf_label_now(tf_tok(tf_t1(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_label_now(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(h0,32,0,0,0),66,4,0,0),126,0,0,0),66,4,0,0),124,0,0,0),167,0,0,0),32,dep,0,0),167,0,0,0),54,0,trap,0),32,dep,0,0),66,0,0,0),81,0,0,0),4,0,0,zpz),32,0,0,0),66,4,0,0),126,0,0,0),167,0,0,0),40,0,trap,0),172,0,0,0),33,q,0,0),lpz),32,q,0,0),32,0,0,0),89,0,0,0),13,0,0,zpz),32,q,0,0),66,4,0,0),126,0,0,0),32,1,0,0),124,0,0,0),167,0,0,0),66,0,0,0),167,0,0,0),54,0,trap,0),32,q,0,0),66,1,0,0),124,0,0,0),33,q),12,0,0,lpz),zpz)) : h0;
/// Computes updated state for typed-record frontend function slot base scr.
fn tf_fb_scr(b0:ints,use_scr:bool,dep:int,soff:int) -> ints ensures ints_len(result)==ints_len(b0) = let base=ints_get(b0,1040034,0),q=ints_get(b0,1040035,0),k=ints_get(b0,1040028,0),lk=ints_get(b0,1040029,0),elem=ints_get(b0,1040030,0),lcp=ints_get(b0,1040031,0),zcp=ints_get(b0,1040032,0),trap=ints_get(b0,1040033,0) in use_scr ? (tf_st3(tf_ld4(tf_label_now(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_label_now(tf_t1(tf_t0((tf_label_now(tf_t1(tf_t0(tf_t1(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_t0(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(b0,32,0,0,0),66,4,0,0),126,0,0,0),66,4,0,0),124,0,0,0),167,0,0,0),40,0,trap,0),172,0,0,0),33,dep,0,0),32,0,0,0),66,4,0,0),126,0,0,0),66,4,0,0),124,0,0,0),167,0,0,0),32,dep,0,0),66,1,0,0),124,0,0,0),167,0,0,0),54,0,trap,0),32,0,0,0),66,4,0,0),126,0,0,0),66,8,0,0),124,0,0,0),32,dep,0,0),32,0,0,0),66,4,0,0),126,0,0,0),126,0,0,0),124,0,0,0),33,soff,0,0),66),33,base,0,0),32,dep,0,0),66,0,0,0),81,0,0,0),13,0,0,lk),32,0,0,0),66,12,0,0),126,0,0,0),66,8,0,0),124,0,0,0),167,0,0,0),40,0,trap,0),172,0,0,0),33,base,0,0),32,0,0,0),66,4,0,0),126,0,0,0),167,0,0,0),40,0,trap,0),172,0,0,0),32,base),125),33,k),lk)),66),33,q),lcp),32,q,0,0),32,k,0,0),89,0,0,0),13,0,0,zcp),32,base,0,0),32,q,0,0),124,0,0,0),66,4,0,0),126,0,0,0),32,1,0,0),124,0,0,0),167,0,0,0),40,0,trap,0),172,0,0,0),33,elem,0,0),32,q,0,0),66,4,0,0),126,0,0,0),32,soff,0,0),124,0,0,0),167,0,0,0),32,elem,0,0),167,0,0,0),54,0,trap,0),32,q,0,0),66,1,0,0),124,0,0,0),33,q,0,0),12,0,0,lcp),zcp)),base,trap)) : b0;
/// Computes updated state for typed-record frontend fold tail continue.
fn tf_fold_tail_go(s:ints,g:ints,f:int,node:int,fnm:int) -> ints
ensures ints_len(result)==ints_len(s)
= let count=ints_get(s,1040036,0),np=ints_get(s,1040037,0),owned=ints_get(s,1040038,0)!=0,sr=ints_get(s,1040039,0),use_scr=ints_get(s,1040040,0)!=0,k=ints_get(s,1040041,0),l=ints_get(s,1040042,0),z=ints_get(s,1040043,0),
      q__99115=k+1,acc=k+10,elem=k+11,soff=k+12,dep=k+13,base=k+14,lcp=z+1,zcp=lcp+1,lk=zcp+1,lpz=z+4,zpz=lpz+1,trap=320+fnm in
  tf_iter_done(tf_fold_end(ints_set(ints_set(ints_set(tf_loop_inc(tf_iter_pop(tf_tok(iterate(tf_load_capture,count,ints_set(tf_t1(tf_t1(tf_iter_load((tf_fe_end(tf_t1(tf_t0(tf_tok(tf_fe_addr((tf_loop_hdr(tf_label_now(tf_t1(tf_t0((tf_fb_scr(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(tf_count_gate(tf_mv(tf_iter_save(iterate(tf_spill_capture,count,ints_set(ints_set(s,4,use_scr ? z+5 : z),1040092,k),g,node,count),owned,false,acc),sr,k),k,trap),1040028,k),1040029,lk),1040030,elem),1040031,lcp),1040032,zcp),1040033,trap),1040034,base),1040035,q__99115),use_scr,dep,soff)),66),33,q__99115),l),q__99115,k,z)),use_scr,q__99115,sr,soff,trap),40,0,trap,0),172),33,elem),use_scr,elem,z)),owned,false,acc),32,elem),32,q__99115),1040091,fnm),g,node,k),303,np,trap,f),owned,false,acc),q__99115,l,z),1040025,lpz),1040026,zpz),1040027,trap),use_scr,dep,q__99115),owned,false,acc);

/// Updates state for typed-record frontend fold tail byte.
fn tf_fold_tail_b(s:ints,g:ints,f:int,node:int,fnm:int) -> ints
ensures ints_len(result)==ints_len(s)
= let owned=ints_get(s,1040044,0)!=0,sr=ints_get(s,1040045,0) in
  sr<0 ? ints_set(s, 0, 0) :
  tf_fold_tail_go(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,1040036,tf_n(g,node,5)-2),1040037,tf_np(g,f)),1040038,owned?1:0),1040039,sr),1040040,(owned && sr==0 && tf_f(g,fnm,3)==3)?1:0),1040041,tf_np(g,fnm)+2),1040042,ints_get(s, 4, 0)+1),1040043,ints_get(s, 4, 0)+2),g,f,node,fnm);

/// Computes updated state for typed-record frontend prepend tail2.
fn tf_prepend_tail2(s:ints,k:int,val:int,len:int) -> ints
ensures ints_len(result)==ints_len(s)
= let idx=ints_get(s,1040046,0),tmp=ints_get(s,1040047,0),l=ints_get(s,1040048,0),z=ints_get(s,1040049,0),trap=ints_get(s,1040050,0) in
  tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_ld4(tf_st3(tf_safe_addr(tf_t1(tf_t0(tf_label_now(tf_tok(tf_t1(tf_tok(tf_tok(tf_tok(tf_tok(tf_t0(tf_t1(tf_safe_addr(tf_t1(tf_t0(tf_tok(tf_safe_addr(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(s,32,idx,0,0),66,0,0,0),85,0,0,0),4,0,0,z),32,idx,0,0),66,1,0,0),125,0,0,0),33,tmp,0,0),tmp,0),40,0,trap,0),172),33,k),idx,0),32,k),167),54,0,trap,0),32,idx,0,0),66,1,0,0),125,0,0,0),33,idx),12,0,0,l),z),66),33,idx),idx,0),val,trap)),32,len,0,0),66,1,0,0),124,0,0,0),167,0,0,0),54,0,trap,0);



/// Computes updated state for typed-record frontend ce index.
fn tf_ce_idx(j:ints,k:int,trap:int) -> ints ensures ints_len(result)==ints_len(j) = k==0 ? tf_hdr_idx(j,trap) : tf_hdr_idx(tf_p1(tf_put(j,124,0,0,0),66,k),trap);
/// Computes updated state for typed-record frontend concat elem.
fn tf_concat_elem(s:ints,i:int,g:ints,id:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let argc=tf_n(g,id,3),k=argc-1-i,v=tf_n(g,id,8+k),b=tf_n(g,id,7),trap=320+ints_get(s, 3, 0) in
   tf_node(tf_ce_idx(tf_node(tf_job((i==0 ? tf_ld4_p(tf_hdr_idx(tf_put(tf_put(tf_put(tf_put(s,54,0,trap,0),167,0,0,0),124,0,0,0),66,argc,0,0),trap)) : s),5,0,0,0,0),v),k,trap),b);
/// Computes updated state for typed-record frontend binary.
fn tf_bin(s:ints,op:int,a:int,b:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_node(tf_node(tf_put(s,op,0,0,0),b),a);




/// Computes updated state for typed-record frontend op7 end.
fn tf_op7_end(z0:ints,r:int,a:int) -> ints ensures ints_len(result)==ints_len(z0) = r>=0 ? z0 : tf_node(z0,a);





/// Computes updated state for typed-record frontend 46 end.
fn tf_46_end(z:ints,g:ints,f46:int,fnm:int,f:int) -> ints ensures ints_len(result)==ints_len(z) = f46==1 && tf_f(g,fnm,3)==3 && tf_f(g,f,3)==3 ? tf_p0(tf_p1(tf_put(tf_put(tf_put(tf_put(tf_hdr_idx(tf_p0(tf_put(z,54,0,320+fnm,0),167),320+fnm),167,0,0,0),124,0,0,0),66,8,0,0),126,0,0,0),66,12),32) : z;
/// Computes updated state for typed-record frontend op4 46 continue.
fn tf_op4_46_go(s:ints,g:ints,id:int,f:int,ty:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let a=ints_get(s,1040051,0),b=ints_get(s,1040052,0),n=ints_get(s,1040053,0),f46=ints_get(s,1040054,0) in
   f<1 || f>=ints_get(s, 3, 0) || tf_f(g,f,3)!=ty || tf_f(g,f,24+(0))!=ty || tf_f(g,f,24+(1))!=1 || (f46==1 && tf_f(g,f,24+(2))!=1) || tf_n(g,b,1)!=ty ||
   tf_n(g,a,1)!=1+2*f46 || n<2 || n>20-f46 || tf_f(g,f,2)!=n+f46 || tf_np(g,f)>24 ? ints_set(s, 0, 0) :
   tf_46_end(tf_node(tf_node((iterate(tf_stage_cap,n-2,ints_set(ints_set(tf_job(s,6+f46,f,id,0,0),1040003,2+f46),1040004,f),g,id,n-2)),b),a),g,f46,ints_get(s, 3, 0),f);

/// Computes typed-record frontend base offset register set.
fn tf_base_reg_s(cur:int,i:int,g:ints) -> int =
  tf_n(g,cur,0)==8 && tf_n(g,cur,1)==3 ? tf_n(g,cur,6) : cur;
/// Runs iteration for typed-record frontend base offset register.
fn tf_base_reg(g:ints,fnm:int,id:int) -> int =
  tf_region(g,fnm,iterate(tf_base_reg_s,32,id,g));
/// Computes updated state for typed-record frontend register length.
fn tf_reg_len(s:ints,g:ints,fnm:int,x:int) -> ints
ensures ints_len(result)==ints_len(s)
= let rx=tf_region(g,fnm,x) in
  rx>=0 ? tf_t1(s,32,rx) :
  tf_n(g,x,0)==42 && tf_n(g,x,1)==3 ? tf_t1(s,66,tf_n(g,x,3)) :
  tf_n(g,x,0)==8 && tf_n(g,x,1)==3 ? (let br=tf_base_reg(g,fnm,tf_n(g,x,6)) in br<0 ? ints_set(s, 0, 0) : tf_t1(s,32,br)) :
  ints_set(s, 0, 0);
/// Computes updated state for typed-record frontend op6 47.
fn tf_op6_47(s:ints,g:ints,fnm:int,a:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_t0(tf_reg_len(tf_reg_len(s,g,fnm,tf_n(g,a,6)),g,fnm,tf_n(g,a,7)),124);
/// Computes updated state for typed-record frontend op7 cat.
fn tf_op7_cat(s:ints,g:ints,fnm:int,rl:int,rr:int) -> ints
ensures ints_len(result)==ints_len(s)
= let b=ints_get(s,1040055,0),c=ints_get(s,1040056,0),l=ints_get(s,1040057,0),np=tf_np(g,fnm),m=l+1,z=m+1 in
  tf_node(
    tf_p1(tf_p1(tf_p1(tf_p0(tf_put(tf_p1(
      tf_job(
        tf_p1(tf_p1(tf_p0(
          tf_job(tf_node(tf_tag(ints_set(s,4,z),z),c),4,l,rr,z,0),
        125),32,rl),32,np),
      4,m,rl,z,0),
    32,np),4,0,0,l),89),66,0),32,np),33,np),
  b);
/// Computes updated state for typed-record frontend op7 continue.
fn tf_op7_go(s:ints,g:ints,a:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let fnm=ints_get(s, 3, 0),rx=tf_region(g,fnm,a),l=ints_get(s, 4, 0)+1,z=l+1 in
   rx>=0 ? tf_op7_end(tf_node(tf_job(tf_node(tf_tag(ints_set(s,4,z),z),c),4,l,rx,z,0),b),rx,a) :
   tf_n(g,a,0)==8 && tf_n(g,a,1)==3 && tf_f(g,fnm,3)!=3 ?
     (let br=tf_base_reg(g,fnm,tf_n(g,a,6)) in
     br<0 ? ints_set(s, 0, 0) :
     tf_node(tf_node(tf_p0(tf_put(tf_node(tf_p1(tf_p0(tf_put(tf_node(tf_put(tf_tag(tf_job(tf_tag(ints_set(s,4,z),z),9,tf_n(g,a,6),b,c,0),l),5,0,0,z),tf_n(g,a,8)),4,0,0,l),84),32,br),tf_n(g,a,7)),4,0,0,l),81),tf_n(g,a,7)),b)) :
   tf_n(g,a,0)==47 && tf_n(g,a,1)==3 && tf_f(g,fnm,3)!=3 ?
     (let rl=tf_region(g,fnm,tf_n(g,a,6)),rr=tf_region(g,fnm,tf_n(g,a,7)) in
     rl<0 || rr<0 ? ints_set(s, 0, 0) : tf_op7_cat(ints_set(ints_set(ints_set(s,1040055,b),1040056,c),1040057,l),g,fnm,rl,rr)) :
   ints_set(s, 0, 0);
/// Computes updated state for typed-record frontend expression continue.
fn tf_expr_go(s:ints,g:ints,id:int,op:int,ty:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let a=ints_get(s,1040058,0),b=ints_get(s,1040059,0),c=ints_get(s,1040060,0),n=ints_get(s,1040061,0) in
   op==1 ? tf_var(s,g,id) : op==2 ? tf_lit(s,g,id) :
   op==3 ? (let __lv1068_0=tf_find_fn(s,g,ints_get(g,9+26*(id-1)+(4),0)) in
 tf_apply_go(ints_set(ints_set(ints_set(s,1040000,ints_get(g,9+26*(id-1)+(5),0)),1040001,tf_np(g,__lv1068_0)),1040002,ints_get(g,9+26*(id-1)+(6),0)),g,id,__lv1068_0,tf_f(g,__lv1068_0,3))) : op==5 || op>=19 && op<=20 ? (let l__97030=ints_get(s, 4, 0)+1,z=l__97030+1 in tf_node(tf_put(tf_by(tf_put(tf_tag(tf_bv(tf_tag(ints_set(s,4,z),z),op,b,c),l__97030),5,0,0,z),op,b),4,0,0,l__97030),a)) :
   op==4 || op==46 ? (let __lv1073_0=op==46 ? 1 : 0,__lv1073_1=tf_find_fn(s,g,ints_get(g,9+26*(id-1)+(4),0)) in
   tf_op4_46_go(ints_set(ints_set(ints_set(ints_set(s,1040051,a),1040052,b),1040053,n),1040054,__lv1073_0),g,id,__lv1073_1,ty)) :
   op==6 ? ((let __ia1072_3=tf_region(g,ints_get(s, 3, 0),a) in let __lv1072_0=ints_get(s, 3, 0) in
   __ia1072_3==0 && tf_f(g,__lv1072_0,3)==3 && ints_get(s, 8, 0)==1 ? tf_t0(tf_tok(tf_ld4(s),40,0,320+__lv1072_0,0),172) :
   __ia1072_3>=0 || (tf_n(g,a,0)==42 && tf_n(g,a,1)==3) ? tf_t1(s,__ia1072_3>=0?32:66,__ia1072_3>=0?__ia1072_3:tf_n(g,a,3)) :
   tf_n(g,a,0)==47 && tf_n(g,a,1)==3 ? tf_op6_47(s,g,__lv1072_0,a) :
  tf_n(g,a,0)==8 && tf_n(g,a,1)==3 ? (let br=tf_base_reg(g,__lv1072_0,tf_n(g,a,6)) in br<0 ? ints_set(s, 0, 0) : tf_t1(s,32,br)) :
  tf_n(g,a,1)!=3 || tf_f(g,__lv1072_0,3)!=3 ? ints_set(s, 0, 0) : tf_node(tf_put(s,32,0,0,0),a))) :
   op==7 && tf_n(g,c,1)==1 ? (let __i155_5=tf_region(g,ints_get(s, 3, 0),a) in
    __i155_5<0 && tf_f(g,ints_get(s, 3, 0),3)!=3 ? tf_op7_go(s,g,a,b,c) :
    let l__97020__97049=ints_get(s, 4, 0)+1, __i155_7=l__97020__97049+1 in
    __i155_5<0 && tf_n(g,a,1)!=3 ? ints_set(s, 0, 0) :
    tf_op7_end(tf_node(tf_job(tf_node(tf_tag(ints_set(s,4,__i155_7),__i155_7),c),4,l__97020__97049,__i155_5>=0?__i155_5:0,__i155_7,0),b),__i155_5,a)) :
   op==8 && ty==3 ? tf_node(tf_node(tf_node(tf_job(s,5,0,0,0,0),a),c),b) :
   (op==12 || op==21) && n==1 ? tf_node(op==12?tf_p0(tf_t0(s,66),125):tf_put(s,69,0,0,0),a) :
   op==28 && ty==5 && n==2 ? tf_bin(s,28,a,b) :
   op==29 && ty==5 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,24,0,0,0),c),b),a) :
   op==44 && n==1 ? tf_node(tf_put(s,25,0,0,0),a) :
  op==36 && n==1 ? tf_node(s,a) :
   op==30 && ty==6 ? tf_p1(s,66,ints_get(g,9+26*(id-1)+(3),0)) :
   op==37 && n==3 ? tf_node(s,c) :
   op==38 && n==2 ? tf_node(tf_p0(tf_node(s,a),319),b) :
  op==45 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,31,0,0,0),c),b),a) :
  op==53 && n==0 ? tf_t0(s,308) :
  op==54 && n==2 ? tf_node(tf_node(tf_put(s,309,0,0,0),b),a) :
  op==55 && n==1 ? tf_node(tf_put(s,310,0,0,0),a) :
  op==56 && n==1 ? tf_node(tf_put(s,311,0,0,0),a) :
  op==57 && n==3 ? tf_node(tf_node(tf_n(g,b,1)==5?tf_p0(tf_node(tf_put(s,312,0,0,0),c),319):tf_node(tf_put(s,312,0,0,0),c),b),a) :
  op==58 && n==3 ? tf_node(tf_node(tf_n(g,b,1)==5?tf_p0(tf_node(tf_put(s,313,0,0,0),c),319):tf_node(tf_put(s,313,0,0,0),c),b),a) :
  op==59 && n==4 ? tf_node(tf_node(tf_n(g,b,1)==5?tf_p0(tf_node(tf_node(tf_put(s,314,0,0,0),ints_get(g,9+26*(id-1)+(9),0)),c),319):tf_node(tf_node(tf_put(s,314,0,0,0),ints_get(g,9+26*(id-1)+(9),0)),c),b),a) :
  op==60 && n==1 ? tf_node(tf_put(s,315,0,0,0),a) :
  op==61 && n==2 ? tf_node(tf_node(tf_put(s,316,0,0,0),b),a) :
  op==62 && n==2 ? tf_node(tf_node(tf_put(s,317,0,0,0),b),a) :
  op==63 && n==2 ? tf_node(tf_node(tf_put(s,318,0,0,0),b),a) :
  op==64 && n==1 ? tf_node(tf_put(s,320,0,0,0),a) :
  op==65 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,321,0,0,0),c),b),a) :
  op==66 && n==2 ? tf_node(tf_node(tf_put(s,322,0,0,0),b),a) :
  op==67 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,323,0,0,0),c),b),a) :
  op==68 && n==3 ? tf_node(tf_node(tf_n(g,b,1)==5?tf_p0(tf_node(tf_put(s,324,0,0,0),c),319):tf_node(tf_put(s,324,0,0,0),c),b),a) :
  op==69 && n==3 ? tf_node(tf_node(tf_n(g,b,1)==5?tf_p0(tf_node(tf_put(s,325,0,0,0),c),319):tf_node(tf_put(s,325,0,0,0),c),b),a) :
  op==70 && n==5 ? (let d=ints_get(g,9+26*(id-1)+(9),0),e=ints_get(g,9+26*(id-1)+(10),0),sd=tf_n(g,d,1)==5?tf_p0(tf_node(tf_node(tf_put(s,326,0,0,0),e),d),319):tf_node(tf_node(tf_put(s,326,0,0,0),e),d),sc=tf_node(sd,c) in tf_node(tf_n(g,b,1)==5?tf_p0(tf_node(sc,b),319):tf_node(sc,b),a)) :
 op==71 && n==2 ? tf_node(tf_node(tf_put(s,327,0,0,0),b),a) :
 op==72 && n==0 ? tf_put(s,328,0,0,0) :
 op==73 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,329,0,0,0),c),b),a) :
 op==74 && n==4 ? tf_node(tf_node(tf_node(tf_node(tf_put(s,330,0,0,0),ints_get(g,9+26*(id-1)+(9),0)),c),b),a) :
 op==75 && n==2 ? tf_node(tf_node(tf_put(s,331,0,0,0),b),a) :
 op==76 && n==2 ? tf_node(tf_node(tf_put(s,332,0,0,0),b),a) :
 op==77 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,333,0,0,0),c),b),a) :
 op==78 && n==1 ? tf_node(tf_put(s,334,0,0,0),a) :
 op==79 && n==2 ? tf_node(tf_node(tf_put(s,335,0,0,0),b),a) :
op==80 && n==1 ? tf_node(tf_put(s,336,0,0,0),a) :
op==81 && n==1 ? tf_node(tf_put(s,337,0,0,0),a) :
op==82 && n==0 ? tf_put(s,338,0,0,0) :
op==83 && n==2 ? tf_node(tf_node(tf_put(s,339,0,0,0),b),a) :
op==84 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,340,0,0,0),c),b),a) :
op==85 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,341,0,0,0),c),b),a) :
op==86 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,342,0,0,0),c),b),a) :
op==87 && n==5 ? (let d=ints_get(g,9+26*(id-1)+(9),0),e=ints_get(g,9+26*(id-1)+(10),0) in tf_node(tf_node(tf_node(tf_node(tf_node(tf_put(s,343,0,0,0),e),d),c),b),a)) :
op==88 && n==2 ? tf_node(tf_node(tf_put(s,344,0,0,0),b),a) :
op==89 && n==2 ? tf_node(tf_node(tf_put(s,345,0,0,0),b),a) :
op==90 && n==2 ? tf_node(tf_node(tf_put(s,346,0,0,0),b),a) :
op==91 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,347,0,0,0),c),b),a) :
op==92 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,348,0,0,0),d),c),b),a)) :
op==93 && n==0 ? tf_put(s,349,0,0,0) :
op==94 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,350,0,0,0),c),b),a) :
op==95 && n==2 ? tf_node(tf_node(tf_put(s,351,0,0,0),b),a) :
op==96 && n==2 ? tf_node(tf_node(tf_put(s,352,0,0,0),b),a) :
op==97 && n==2 ? tf_node(tf_node(tf_put(s,353,0,0,0),b),a) :
op==98 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,354,0,0,0),d),c),b),a)) :
op==99 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,355,0,0,0),c),b),a) :
op==100 && n==2 ? tf_node(tf_node(tf_put(s,356,0,0,0),b),a) :
op==101 && n==2 ? tf_node(tf_node(tf_put(s,357,0,0,0),b),a) :
op==102 && n==2 ? tf_node(tf_node(tf_put(s,358,0,0,0),b),a) :
op==103 && n==0 ? tf_put(s,359,0,0,0) :
op==104 && n==5 ? (let d=ints_get(g,9+26*(id-1)+(9),0),e=ints_get(g,9+26*(id-1)+(10),0) in tf_node(tf_node(tf_node(tf_node(tf_node(tf_put(s,360,0,0,0),e),d),c),b),a)) :
op==105 && n==2 ? tf_node(tf_node(tf_put(s,361,0,0,0),b),a) :
op==106 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,362,0,0,0),c),b),a) :
op==107 && n==0 ? tf_put(s,363,0,0,0) :
op==108 && n==2 ? tf_node(tf_node(tf_put(s,364,0,0,0),b),a) :
op==109 && n==2 ? tf_node(tf_node(tf_put(s,365,0,0,0),b),a) :
op==110 && n==2 ? tf_node(tf_node(tf_put(s,366,0,0,0),b),a) :
op==111 && n==0 ? tf_put(s,367,0,0,0) :
op==112 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,368,0,0,0),c),b),a) :
op==113 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,369,0,0,0),d),c),b),a)) :
op==114 && n==1 ? tf_node(tf_put(s,370,0,0,0),a) :
op==115 && n==2 ? tf_node(tf_node(tf_put(s,371,0,0,0),b),a) :
op==116 && n==1 ? tf_node(tf_put(s,372,0,0,0),a) :
op==117 && n==2 ? tf_node(tf_node(tf_put(s,373,0,0,0),b),a) :
op==118 && n==2 ? tf_node(tf_node(tf_put(s,374,0,0,0),b),a) :
op==119 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,375,0,0,0),c),b),a) :
op==120 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,376,0,0,0),d),c),b),a)) :
op==121 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,377,0,0,0),d),c),b),a)) :
op==122 && n==2 ? tf_node(tf_node(tf_put(s,378,0,0,0),b),a) :
op==123 && n==1 ? tf_node(tf_put(s,379,0,0,0),a) :
op==124 && n==2 ? tf_node(tf_node(tf_put(s,380,0,0,0),b),a) :
op==125 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,381,0,0,0),c),b),a) :
op==126 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,382,0,0,0),c),b),a) :
op==127 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,383,0,0,0),c),b),a) :
op==128 && n==2 ? tf_node(tf_node(tf_put(s,384,0,0,0),b),a) :
op==129 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,385,0,0,0),d),c),b),a)) :
op==130 && n==1 ? tf_node(tf_put(s,386,0,0,0),a) :
op==131 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,387,0,0,0),c),b),a) :
op==132 && n==1 ? tf_node(tf_put(s,388,0,0,0),a) :
op==133 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,389,0,0,0),c),b),a) :
op==134 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,390,0,0,0),c),b),a) :
op==135 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,391,0,0,0),c),b),a) :
op==136 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,392,0,0,0),c),b),a) :
op==137 && n==2 ? tf_node(tf_node(tf_put(s,393,0,0,0),b),a) :
op==138 && n==2 ? tf_node(tf_node(tf_put(s,394,0,0,0),b),a) :
op==139 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,395,0,0,0),c),b),a) :
op==140 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,396,0,0,0),c),b),a) :
op==141 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,397,0,0,0),c),b),a) :
op==142 && n==5 ? (let d=ints_get(g,9+26*(id-1)+(9),0),e=ints_get(g,9+26*(id-1)+(10),0) in tf_node(tf_node(tf_node(tf_node(tf_node(tf_put(s,398,0,0,0),e),d),c),b),a)) :
op==143 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,399,0,0,0),d),c),b),a)) :
op==144 && n==5 ? (let d=ints_get(g,9+26*(id-1)+(9),0),e=ints_get(g,9+26*(id-1)+(10),0) in tf_node(tf_node(tf_node(tf_node(tf_node(tf_put(s,400,0,0,0),e),d),c),b),a)) :
op==145 && n==1 ? tf_node(tf_put(s,401,0,0,0),a) :
op==146 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,402,0,0,0),d),c),b),a)) :
op==148 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,404,0,0,0),d),c),b),a)) :
op==149 && n==2 ? tf_node(tf_node(tf_put(s,405,0,0,0),b),a) :
op==150 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,406,0,0,0),c),b),a) :
op==151 && n==3 ? tf_node(tf_node(tf_node(tf_put(s,407,0,0,0),c),b),a) :
op==152 && n==2 ? tf_node(tf_node(tf_put(s,408,0,0,0),b),a) :
op==153 && n==2 ? tf_node(tf_node(tf_put(s,409,0,0,0),b),a) :
op==154 && n==2 ? tf_node(tf_node(tf_put(s,410,0,0,0),b),a) :
op==155 && n==2 ? tf_node(tf_node(tf_put(s,411,0,0,0),b),a) :
op==156 && n==2 ? tf_node(tf_node(tf_put(s,412,0,0,0),b),a) :
op==157 && n==2 ? tf_node(tf_node(tf_put(s,413,0,0,0),b),a) :
op==173 && n==1 ? tf_node(tf_put(s,414,0,0,0),a) :
op==174 && n==2 ? tf_node(tf_node(tf_put(s,415,0,0,0),b),a) :
op==175 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,416,0,0,0),d),c),b),a)) :
  op==147 && n==4 ? (let d=ints_get(g,9+26*(id-1)+(9),0) in tf_node(tf_node(tf_node(tf_node(tf_put(s,403,0,0,0),d),c),b),a)) :
   (op==42 && ty==3 && ((ints_get(g,9+26*(id-1)+(3),0)>=0-1 && ints_get(g,9+26*(id-1)+(3),0)<=4) || ints_get(g, 4, 0)==-1) ? (let __lv1071_0=ints_get(g,9+26*(id-1)+(3),0) in
   b>0 && c>0 && tf_f(g,ints_get(s, 3, 0),3)==3 ? (__lv1071_0==0-1 ? tf_node(tf_node(tf_job(s,8,0,0,0,0),c),b) : ints_get(g,9+26*(id-1)+(12),0)==1 && __lv1071_0>=1 && __lv1071_0<=4 ? iterate(tf_concat_elem,__lv1071_0,s,g,id) : s) : s) :
   op==47 && ty==3 ? s :
   let k__98039=(op>=9 && op<=11 ? op+115 :
   op>=13 && op<=14 ? op+((tf_n(g,a,1))==2?57:68) : op==15 ? 83 :
   op==16 ? 87 : op==17 ? 85 : op==18 ? 89 : op>=22 && op<=24 ? (op==22 ? 130 : op+110) : op>=32 && op<=34 ? op+95 : op>=48 && op<=52 ? op+87 : 0) in k__98039==0 || n!=2 ? ints_set(s, 0, 0) : tf_bin(s,k__98039,a,b));


/// Computes updated state for typed-record frontend dispatch byte.
fn tf_dispatch_b(s:ints,g:ints,k:int,a:int,b:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let c=ints_get(s,1040062,0),d=ints_get(s,1040063,0) in
   k==1 ? (a>=1 && a<=ints_get(g, 1, 0) ? (let nb=9+26*(a-1) in tf_expr_go(ints_set(ints_set(ints_set(ints_set(s,1040058,ints_get(g, nb+6, 0)),1040059,ints_get(g, nb+7, 0)),1040060,ints_get(g, nb+8, 0)),1040061,ints_get(g, nb+5, 0)),g,a,ints_get(g, nb, 0),ints_get(g, nb+1, 0))) : tf_expr_go(ints_set(ints_set(ints_set(ints_set(s,1040058,0),1040059,0),1040060,0),1040061,0),g,a,0,0)) : k==2 ? tf_tok(s,a,b,c,d) : k==3 ? tf_label_now(s,a) :
   k==4 ? (let __lv1066_0=tf_np(g,ints_get(s, 3, 0)),__lv1066_1=320+ints_get(s, 3, 0),
     __lv1066_2=tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(s,33,__lv1066_0,0,0),32,__lv1066_0,0,0),32,b,0,0),84,0,0,0),4,0,0,a),
     __lv1066_3=tf_safe_addr(__lv1066_2,__lv1066_0,b),
     __lv1066_4=tf_tok(tf_t0(tf_tok(__lv1066_3,40,0,__lv1066_1,0),172),5,0,0,c)
   in tf_label_now(__lv1066_4,a)) : k==5 ? (let k__97022=tf_np(g,ints_get(s, 3, 0)) in tf_store_tail_b(s,k__97022,k__97022+1,ints_get(s, 4, 0)+1,320+ints_get(s, 3, 0))) : k==6 ? (let __lv1069_0=ints_get(s, 3, 0),__lv1069_1=tf_n(g,b,5)-2,__lv1069_2=tf_np(g,a),__lv1069_3=tf_f(g,a,3)==3,__lv1069_4=tf_f(g,a,3)==5,
      __lv1069_5=tf_np(g,__lv1069_0)+2,__lv1069_6=__lv1069_5+1,__lv1069_7=__lv1069_5+14,__lv1069_8=ints_get(s, 4, 0)+1,__lv1069_9=__lv1069_8+1,__lv1069_10=320+__lv1069_0 in
  tf_iter_tail2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(tf_label_now(tf_t1(tf_t0(tf_iter_z(tf_count_gate(tf_t1(tf_iter_save(iterate(tf_spill_capture,__lv1069_1,ints_set(ints_set(s,4,__lv1069_9),1040092,__lv1069_5),g,b,__lv1069_1),__lv1069_3,__lv1069_4,__lv1069_7),33,__lv1069_5),__lv1069_5,__lv1069_10),g,__lv1069_0,b,__lv1069_3,__lv1069_10),66),33,__lv1069_6),__lv1069_8),1040014,__lv1069_1),1040015,__lv1069_2),1040016,__lv1069_3?1:0),1040017,__lv1069_4?1:0),1040018,__lv1069_5),1040019,__lv1069_6),1040020,__lv1069_7),1040021,__lv1069_8),1040022,__lv1069_9),1040023,__lv1069_10),g,a,b,__lv1069_0)) : k==7 ? (let fnm__97032=ints_get(s, 3, 0),owned=tf_f(g,a,3)==3,r=tf_region(g,fnm__97032,tf_n(g,b,6)) in
  tf_fold_tail_b(ints_set(ints_set(s,1040044,owned?1:0),1040045,r>=0 ? r : (owned ? 0 : 0-1)),g,a,b,fnm__97032)) : k==8 ? (let fnm__98038=ints_get(s, 3, 0),k=tf_np(g,fnm__98038)+2,val=k+13,len=k+14,idx=k+15,tmp=k+16,
     l=ints_get(s, 4, 0)+1,z=l+1,trap=320+fnm__98038 in
  tf_prepend_tail2(ints_set(ints_set(ints_set(ints_set(ints_set(tf_label_now(tf_t1(tf_t1(tf_t1(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_tok(tf_t0(tf_tok(tf_ld4(tf_t1(ints_set(s,4,z),33,val)),40,0,trap,0),172),33,len,0,0),32,val,0,0),32,val,0,0),32,len,0,0),66,1,0,0),124,0,0,0),81,0,0,0),125,0,0,0),33,val),32,len),33,idx),l),1040046,idx),1040047,tmp),1040048,l),1040049,z),1040050,trap),k,val,len)) : k==9 ? tf_op7_go(s,g,a,b,c) : ints_set(s, 0, 0);
/// Computes updated state for typed-record frontend dispatch.
fn tf_dispatch(s:ints,g:ints,p:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_dispatch_b(ints_set(ints_set(s,1040062,ints_get(s, p+3, 0)),1040063,ints_get(s, p+4, 0)),g,ints_get(s, p, 0),ints_get(s, p+1, 0),ints_get(s, p+2, 0));
/// Computes updated state for typed-record frontend tick.
fn tf_tick(s:ints,i:int,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let z=ints_get(s, 1, 0) in
   z==0 || ints_get(s, 0, 0)!=1 ? s : tf_dispatch(ints_set(s,1,z-1),g,925000+5*(z-1));
/// Computes updated state for typed-record frontend extent compare equal.
fn tf_extent_eq(s:ints,slot:int,exact:int,trap:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_tok(tf_t0(tf_l66(s,slot,exact),85),13,0,0,trap);
/// Computes typed-record frontend register sz.
fn tf_reg_sz(g:ints,r:int) -> int =
  r>=0 && r<=2 ? ints_get(g, 5+r, 0) :
  r>=3 && r<=7 && ints_get(g, 4, 0)<-3 && ints_get(g, 4, 0)>-1000 ? ints_get(g, 9+26*ints_get(g, 1, 0)+44*ints_get(g, 2, 0)+r-3, 0) : 0;
/// Computes typed-record frontend register offset set.
fn tf_reg_off_s(a:int,k:int,g:ints) -> int = a+tf_reg_sz(g,k);
/// Updates state for typed-record frontend gate loan continue.
fn tf_gate_loan_go(s:ints,g:ints,i:int,f:int,region:int,t:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_f(g,f,24+(i))!=3 ? s : region<0 || region>7 ? ints_set(s, 0, 0) :
  let p=region+region,n=tf_reg_sz(g,region),at=4*iterate(tf_reg_off_s,region,0,g) in
  n<1 ? ints_set(s, 0, 0) : tf_extent_eq(tf_extent_eq(s,p,n,t),p+1,at,t);

/// Computes updated state for typed-record frontend gate loan.
fn tf_gate_loan(s:ints,i:int,g:ints,f:int) -> ints
ensures ints_len(result)==ints_len(s)
= tf_gate_loan_go(s,g,i,f,tf_rr(g,f,i),320+f);
/// Updates state for typed-record frontend gate byte.
fn tf_gate_b(s:ints,f:int,g:ints,owner:int,a:int) -> ints
ensures ints_len(result)==ints_len(s)
= let b=ints_get(s,1040064,0),c=ints_get(s,1040065,0),d=ints_get(s,1040066,0),e=ints_get(s,1040067,0),f2=ints_get(s,1040068,0),g2=ints_get(s,1040069,0),extent=ints_get(s,1040070,0) in
  owner<1 || owner>4194304 || a<0 || a>4194304 || (b<0 || b>524288) || (c<0 || c>524288) || (d<0 || d>524288) || (e<0 || e>524288) || (f2<0 || f2>524288) || (g2<0 || g2>524288) || extent!=4*(owner+a+b+c+d+e+f2+g2) ? ints_set(s, 0, 0) :
  tf_tok(tf_tok(tf_tok(tf_tok(iterate(tf_gate_loan,tf_f(g,f,2),s,g,f),304,0,0,0),66,extent==4*owner ? (tf_f(g,f,3)==3 && extent>32768 ? 4*extent : extent<131072 ? 131072 : extent) : extent,0,0),85,0,0,0),13,0,0,320+f);
// Public record vectors group region descriptors before scalar parameters.
// Normalize them into the internal logical order once, at the root entry.
/// Computes updated state for typed-record frontend public save.
fn tf_public_save(s:ints,i:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = tf_mv(s,i,np+i);
/// Computes updated state for typed-record frontend pp hi.
fn tf_pp_hi(a:ints,hi:bool,np:int,incoming:int,p:int) -> ints
 ensures ints_len(result)==ints_len(a)
 = hi ? tf_mv(a,np+incoming+1,p+1) : a;
/// Computes updated state for typed-record frontend pp emit.
fn tf_pp_emit(s:ints,g:ints,f:int,i:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=ints_get(s,1040071,0),r=ints_get(s,1040072,0),total=ints_get(s,1040073,0),incoming=tf_f(g,f,24+(i))==3 ? r+r : (total+total)+p-(r+r) in
   tf_pp_hi(tf_mv(s,np+incoming,p),tf_f(g,f,24+(i))==3 || tf_f(g,f,24+(i))==5,np,incoming,p);

/// Computes updated state for typed-record frontend public param.
fn tf_public_param(s:ints,i:int,g:ints,f:int,np:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=tf_pr(g,f,i),r=tf_rr(g,f,i),total=tf_rr(g,f,tf_f(g,f,2)) in
   r<0 || r>2147483647 || total<0 || total>2147483647 ? ints_set(s, 0, 0) :
   tf_pp_emit(ints_set(ints_set(ints_set(s,1040071,p),1040072,r),1040073,total),g,f,i,np);
/// Updates state for typed-record frontend done.
fn tf_done(s:ints,own:bool,is5:bool,f:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ints_get(s, 0, 0)!=1 || ints_get(s, 1, 0)!=0 ? ints_set(s, 0, 0) :
   tf_t0(tf_label_now(tf_t0((own ? tf_t1(s,65,1) : s),is5 ? 23 : 305),320+f),306);
// Optional proof-bound pure-scalar DAG lowering. Supports pure scalar ops,
// short-circuit bool ops, and calls to earlier scalar helpers. Mark backward
// in a 512-node window [lo,root], assign compact frame slots in s[16..527],
// and emit each marked node once. Falls back cleanly to tf_tick when ineligible.
/// Computes updated state for typed-record projection mark arg.
fn tp_mark_arg(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= let x=ints_get(g,9+26*(id-1)+(6+j),0) in
  ints_get(s, 5, 0)!=1 || x<lo || x>=id || tf_n(g,x,1)==3 ? ints_set(s,5,0) : ints_set(s,(ints_len(s)==4194304?1080000:914048)+(x-lo),1);
/// Updates state for typed-record projection mark set.
fn tp_mark_set(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(s,(ints_len(s)==4194304?1080000:914048)+(ints_get(g,9+26*(id-1)+(6+j),0)-lo),1);


/// Computes updated state for typed-record projection mark d.
fn tp_mark_d(s:ints,g:ints,id:int,lo:int,arity:int,k:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(s, 5, 0)!=1 || (ints_get(s, (ints_len(s)==4194304?1080000:914048)+(id-lo), 0)!=1 && k!=67 && k!=150 && k!=151 && (k!=3 || ints_get(s, 911999, 0)!=0)) ? s :
  ints_get(g,9+26*(id-1)+(1),0)==3 ? ints_set(s,5,0) :
  k==3 ? (let __lv1076_0=tf_find_fn(s,g,ints_get(g,9+26*(id-1)+(4),0)) in
  __lv1076_0<1 || __lv1076_0>=ints_get(s, 3, 0) || tf_f(g,__lv1076_0,3)==3 || tf_f(g,__lv1076_0,3)!=ints_get(g,9+26*(id-1)+(1),0) || arity!=tf_f(g,__lv1076_0,2) || arity<1 || arity>20 || tf_np(g,__lv1076_0)<1 || tf_np(g,__lv1076_0)>24 ?
    ints_set(s,5,0) : ints_set(iterate(tp_mark_arg,arity,s,g,id,lo),(ints_len(s)==4194304?1080000:914048)+(id-lo),1)) :
  k==4 ? (let __lv1076_4=tf_find_fn(s,g,ints_get(g,9+26*(id-1)+(4),0)) in
  __lv1076_4<1 || __lv1076_4>=ints_get(s, 3, 0) || tf_f(g,__lv1076_4,3)!=ints_get(g,9+26*(id-1)+(1),0) || tf_f(g,__lv1076_4,24+(0))!=ints_get(g,9+26*(id-1)+(1),0) || tf_f(g,__lv1076_4,24+(1))!=1 || tf_n(g,ints_get(g,9+26*(id-1)+(6),0),1)!=1 || tf_n(g,ints_get(g,9+26*(id-1)+(7),0),1)!=ints_get(g,9+26*(id-1)+(1),0) || arity<2 || arity>8 || tf_f(g,__lv1076_4,2)!=arity || tf_np(g,__lv1076_4)<1 || tf_np(g,__lv1076_4)>24 ?
    ints_set(s,5,0) : iterate(tp_mark_arg,arity,s,g,id,lo)) :
  (let a__97053=ints_get(g,9+26*(id-1)+(6),0),b=ints_get(g,9+26*(id-1)+(7),0),c=ints_get(g,9+26*(id-1)+(8),0) in
  !(k>=1 && k<=2 || k==5 || k>=9 && k<=24 || k>=28 && k<=30 || k>=36 && k<=38 || k>=44 && k<=45 || k>=32 && k<=34 || k>=48 && k<=160 || k==173 || k==174 || k==175) ||
  arity>=1 && (a__97053<lo || a__97053>=id) || arity>=2 && (b<lo || b>=id) || arity>=3 && (c<lo || c>=id) || ((k==59||k==70||k==74||k==87||k==92||k==104||k==113||k==120||k==121||k==129||k==142||k==143||k==144||k==146||k==147||k==148||k==175) && (ints_get(g,9+26*(id-1)+(9),0)<lo || ints_get(g,9+26*(id-1)+(9),0)>=id)) || ((k==70||k==87||k==104||k==142||k==144) && (ints_get(g,9+26*(id-1)+(10),0)<lo || ints_get(g,9+26*(id-1)+(10),0)>=id)) ?
    ints_set(s,5,0) :
  ((k==67||k==150||k==151) ? ints_set(iterate(tp_mark_set,3,s,g,id,lo),(ints_len(s)==4194304?1080000:914048)+(id-lo),1) : iterate(tp_mark_set,k==70||k==87||k==104||k==142||k==144?5:(k==59||k==74||k==92||k==113||k==120||k==121||k==129||k==143||k==146||k==147||k==148||k==175?4:(arity<3?arity:3)),s,g,id,lo)));

/// Computes updated state for typed-record projection mark.
fn tp_mark(s:ints,i:int,g:ints,n:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=n-i in
  tp_mark_d(s,g,id,ints_get(s, 6, 0),ints_get(g,9+26*(id-1)+(5),0),ints_get(g,9+26*(id-1)+(0),0));
/// Computes updated state for typed-record projection assign.
fn tp_assign(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(s, (ints_len(s)==4194304?1080000:914048)+i, 0)!=1 ? s :
  let c=ints_get(s, 7, 0),lo=ints_get(s, 6, 0),nd=lo+i,step=ints_get(g,9+26*(nd-1)+(0),0)==4?18:(ints_get(g,9+26*(nd-1)+(1),0)==5?2:1) in
  ints_set(ints_set(s, (ints_len(s)==4194304?1070000:912000)+i, c), 7, c+step);
/// Computes updated state for typed-record projection cond arm.
fn tp_cond_arm(s:ints,v:int,ty5:bool) -> ints ensures ints_len(result)==ints_len(s) = ty5 ? tf_ld2(s,v) : tf_t1(s,32,v);
/// Computes updated state for typed-record projection boolean arm.
fn tp_bool_arm(s:ints,v:int,is_v:bool,k:int) -> ints ensures ints_len(result)==ints_len(s) = is_v ? tf_t1(s,32,v) : (k==1 ? tf_t1(s,65,1) : tf_t0(s,65));

/// Computes updated state for typed-record projection push arg.
fn tp_push_arg(s:ints,j:int,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=ints_get(s, 6, 0),x=ints_get(g,9+26*(id-1)+(6+j),0) in
  let slot=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(x-lo), 0) in tf_n(g,x,1)==5 ? tf_ld2(s,slot) : tf_t1(s,32,slot);


/// Computes updated state for typed-record projection iter push capacity.
fn tp_iter_push_cap(s:ints,i:int,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=ints_get(s, 6, 0),x=ints_get(g,9+26*(id-1)+(8+i),0) in
  let slot=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(x-lo), 0) in tf_n(g,x,1)==5 ? tf_ld2(s,slot) : tf_t1(s,32,slot);
/// Computes updated state for typed-record projection opcode continue.
fn tp_op_go(s:ints,g:ints,id:int,np:int,k:int) -> ints
ensures ints_len(result)==ints_len(s)
= let a=ints_get(s,1040074,0),b=ints_get(s,1040075,0),c=ints_get(s,1040076,0) in
  k==5 ? (let __ia1078_4=ints_get(g,9+26*(id-1)+(1),0)==5 in let __lv1078_0=ints_get(s, 4, 0)+1,__lv1078_1=__lv1078_0+1 in
  tf_label_now(tp_cond_arm(tf_label_now(tf_tok(tp_cond_arm(tf_tok(tf_t1(ints_set(s,4,__lv1078_1),32,a),4,0,0,__lv1078_0),b,__ia1078_4),5,0,0,__lv1078_1),__lv1078_0),c,__ia1078_4),__lv1078_1)) :
  k>=19&&k<=20 ? (let l__97040=ints_get(s, 4, 0)+1,z=l__97040+1 in
  tf_label_now(tp_bool_arm(tf_label_now(tf_tok(tp_bool_arm(tf_tok(tf_t1(ints_set(s,4,z),32,a),4,0,0,l__97040),b,k==19,1),5,0,0,z),l__97040),b,k!=19,0),z)) :
  k==21 ? tf_t0(tf_t1(s,32,a),69) :
  k==28 || (k>=13&&k<=14 && tf_n(g,ints_get(g,9+26*(id-1)+(6),0),1)==5) ? (let __i165_0=tf_tok(tf_tok(tf_tok(tf_tok(s,32,a,0,0),32,a+1,0,0),32,b,0,0),32,b+1,0,0) in k==28 ? tf_t0(__i165_0,28) : tf_t1(__i165_0,29,k==14?1:0)) :
  k==29 ? tf_t0(tf_t1(tf_t1(tf_ld2(s,a),32,b),32,c),24) :
  (k==44 ? tf_t0(tf_ld2(s,a),25) :
  k==36 ? tf_t1(s,32,a) :
  k==45 ? tf_t0(tf_t1(tf_t1(tf_ld2(s,a),32,b),32,c),31) :
  k==53 ? tf_t0(s,308) :
  k==54 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),309) :
  k==55 ? tf_t0(tf_t1(s,32,a),310) :
  k==56 ? tf_t0(tf_t1(s,32,a),311) :
  k==57 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),312) :
  k==58 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),313) :
  k==59 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),314) :
  k==60 ? tf_t0(tf_t1(s,32,a),315) :
  k==61 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),316) :
  k==62 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),317) :
  k==63 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),318) :
  k==64 ? tf_t0(tf_t1(s,32,a),320) :
  k==65 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),321) :
  k==66 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),322) :
  k==67 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),323) :
  k==68 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),324) :
  k==69 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),325) :
  k==70 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(10),0)-ints_get(s, 6, 0)), 0)),326) :
 k==71 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),327) :
 k==72 ? tf_t0(s,328) :
 k==73 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),329) :
 k==74 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),330) :
 k==75 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),331) :
 k==76 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),332) :
 k==77 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),333) :
 k==78 ? tf_t0(tf_t1(s,32,a),334) :
 k==79 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),335) :
k==80 ? tf_t0(tf_t1(s,32,a),336) :
k==81 ? tf_t0(tf_t1(s,32,a),337) :
k==82 ? tf_t0(s,338) :
k==83 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),339) :
k==84 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),340) :
k==85 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),341) :
k==86 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),342) :
k==87 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(10),0)-ints_get(s, 6, 0)), 0)),343) :
k==88 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),344) :
k==89 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),345) :
k==90 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),346) :
k==91 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),347) :
k==92 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),348) :
k==93 ? tf_t0(s,349) :
k==94 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),350) :
k==95 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),351) :
k==96 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),352) :
k==97 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),353) :
k==98 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),354) :
k==99 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),355) :
k==100 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),356) :
k==101 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),357) :
k==102 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),358) :
k==103 ? tf_t0(s,359) :
k==104 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(10),0)-ints_get(s, 6, 0)), 0)),360) :
k==105 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),361) :
k==106 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),362) :
k==107 ? tf_t0(s,363) :
k==108 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),364) :
k==109 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),365) :
k==110 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),366) :
k==111 ? tf_t0(s,367) :
k==112 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),368) :
k==113 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),369) :
k==114 ? tf_t0(tf_t1(s,32,a),370) :
k==115 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),371) :
k==116 ? tf_t0(tf_t1(s,32,a),372) :
k==117 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),373) :
k==118 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),374) :
k==119 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),375) :
k==120 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),376) :
k==121 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),377) :
k==122 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),378) :
k==123 ? tf_t0(tf_t1(s,32,a),379) :
k==124 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),380) :
k==125 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),381) :
k==126 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),382) :
k==127 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),383) :
k==128 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),384) :
k==129 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),385) :
k==130 ? tf_t0(tf_t1(s,32,a),386) :
k==131 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),387) :
k==132 ? tf_t0(tf_t1(s,32,a),388) :
k==133 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),389) :
k==134 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),390) :
k==135 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),391) :
k==136 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),392) :
k==137 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),393) :
k==138 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),394) :
k==139 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),395) :
k==140 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),396) :
k==141 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),397) :
k==142 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(10),0)-ints_get(s, 6, 0)), 0)),398) :
k==143 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),399) :
k==144 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(10),0)-ints_get(s, 6, 0)), 0)),400) :
k==145 ? tf_t0(tf_t1(s,32,a),401) :
k==146 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),402) :
k==147 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),403) :
k==148 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),404) :
k==149 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),405) :
k==150 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),406) :
k==151 ? tf_t0(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),407) :
k==152 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),408) :
k==153 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),409) :
k==154 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),410) :
k==155 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),411) :
k==156 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),412) :
k==157 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),413) :
k==173 ? tf_t0(tf_t1(s,32,a),414) :
k==174 ? tf_t0(tf_t1(tf_t1(s,32,a),32,b),415) :
k==175 ? tf_t0(tf_t1(tf_t1(tf_t1(tf_t1(s,32,a),32,b),32,c),32,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(9),0)-ints_get(s, 6, 0)), 0)),416) :
  k==159 ? (let lb=ints_get(s,980991,0),rs=ints_get(s,980992,0) in lb<=0 ? ints_set(s,0,0) : tf_tok(tf_t1(tf_t1(s,32,a),33,rs),12,0,0,lb)) :
  k==160 ? (let lc=ints_get(s,980990,0) in lc<=0 ? ints_set(s,0,0) : tf_tok(s,12,0,0,lc)) :
  k==37 || k==30 ? tf_t1(s,k==30?66:32,k==30?ints_get(g,9+26*(id-1)+(3),0):c) :
  k==38 ? (ints_get(g,9+26*(id-1)+(1),0)==5 ? tf_ld2(s,b) : tf_t1(s,32,b)) :
  k==12 ? tf_t0(tf_t1(tf_t0(s,66),32,a),125) :
  k==3 ? (let __lv1079_0=tf_find_fn(s,g,ints_get(g,9+26*(id-1)+(4),0)),__lv1079_1=ints_get(g,9+26*(id-1)+(5),0),
      __lv1079_2=iterate(tp_push_arg,__lv1079_1,s,g,id,np) in
  (let __lv1079_3=tf_tok(__lv1079_2,303,tf_np(g,__lv1079_0),320+ints_get(s, 3, 0),__lv1079_0) in tf_f(g,__lv1079_0,3)==5 ? tf_t0(__lv1079_3,22) : __lv1079_3)) :
  k==4 ? (let fnm=ints_get(s, 3, 0),f4=tf_find_fn(s,g,ints_get(g,9+26*(id-1)+(4),0)),cnt4=ints_get(g,9+26*(id-1)+(5),0)-2,f5=tf_f(g,f4,3)==5,
      kb=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(id-ints_get(s, 6, 0)), 0)+2,q4=kb+1,acc4=kb+14,l4=ints_get(s, 4, 0)+1,z4=l4+1,tr4=320+fnm in
  tf_iter_tail2(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(tf_label_now(tf_t1(tf_t0(tf_count_gate(tf_t1(tf_t1(tf_iter_save(tp_cond_arm(iterate(tf_spill_capture,cnt4,ints_set(iterate(tp_iter_push_cap,cnt4,ints_set(s,4,z4),g,id,np),1040092,kb),g,id,cnt4),b,f5),false,f5,acc4),32,a),33,kb),kb,tr4),66),33,q4),l4),1040014,cnt4),1040015,tf_np(g,f4)),1040016,0),1040017,f5?1:0),1040018,kb),1040019,q4),1040020,acc4),1040021,l4),1040022,z4),1040023,tr4),g,f4,id,fnm)) :
  let op__98043=(k>=9 && k<=11 ? k+115 :
   k>=13 && k<=14 ? k+((tf_n(g,ints_get(g,9+26*(id-1)+(6),0),1))==2?57:68) : k==15 ? 83 :
   k==16 ? 87 : k==17 ? 85 : k==18 ? 89 : k>=22 && k<=24 ? (k==22 ? 130 : k+110) : k>=32 && k<=34 ? k+95 : k>=48 && k<=52 ? k+87 : 0) in op__98043==0 ? ints_set(s, 0, 0) :
  tf_t0(tf_t1(tf_t1(s,32,a),32,b),op__98043));

/// Computes updated state for typed-record projection opcode.
fn tp_op(s:ints,g:ints,id:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=ints_get(s, 6, 0),k=ints_get(g,9+26*(id-1)+(0),0) in
  k==2 ? tf_lit(s,g,id) : k==1 ? tf_var(s,g,id) :
  tp_op_go(ints_set(ints_set(ints_set(s,1040074,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(6),0)-lo), 0)),1040075,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(7),0)-lo), 0)),1040076,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(ints_get(g,9+26*(id-1)+(8),0)-lo), 0)),g,id,np,k);

/// Computes updated state for typed-record projection row st.
fn tp_row_st(v:ints,ty:int,slot:int) -> ints ensures ints_len(result)==ints_len(v) = ty==5 ? tf_st2(v,slot) : tf_t1(v,33,slot);
/// Computes updated state for typed-record projection row.
fn tp_row(s:ints,i:int,g:ints,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(s, 0, 0)!=1 || ints_get(s, (ints_len(s)==4194304?1080000:914048)+i, 0)!=1 ? s :
  let id=lo+i,slot=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+i, 0) in
  tp_row_st(tp_op(s,g,id,np),ints_get(g,9+26*(id-1)+(1),0),slot);
/// Computes typed-record projection is br.
fn tp_is_br(k:int) -> int = (k==5 || k==19 || k==20 || k==158) ? 1 : 0;
/// Computes typed-record projection has br set.
fn tp_has_br_s(a:int,i:int,g:ints,lo:int,s:ints) -> int = a==1 ? 1 : (ints_get(s, (ints_len(s)==4194304?1080000:914048)+i, 0)==1 && tp_is_br(ints_get(g,9+26*(lo+i-1)+(0),0))==1 ? 1 : 0);
/// Computes typed-record projection any br set.
fn tp_any_br_s(a:int,i:int,g:ints,lo:int) -> int = a==1 ? 1 : tp_is_br(ints_get(g,9+26*(lo+i-1)+(0),0));
/// Computes updated state for typed-record projection le copy.
fn tp_le_copy(s:ints,g:ints,lo:int,np:int,src:int,dst:int) -> ints
ensures ints_len(result)==ints_len(s)
= src==dst || src<lo || dst<lo ? s :
  let ss=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(src-lo), 0),sd=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(dst-lo), 0) in
  ints_get(g,9+26*(dst-1)+(1),0)==5 ? tf_st2(tf_ld2(s,ss),sd) : tf_t1(tf_t1(s,32,ss),33,sd);
/// Computes updated state for typed-record projection ld root.
fn tp_ld_root(s:ints,g:ints,root:int,slot:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(g,9+26*(root-1)+(1),0)==5 ? tf_ld2(s,slot) : tf_t1(s,32,slot);
/// Computes typed-record projection sh lca step.
fn tp_sh_lca_step(a:int,i:int,s:ints) -> int =
  let pk=(ints_len(s)==4194304?32768:4096),b1=(a/pk)-1,b2=(a%pk)-1 in
  b1==b2 || b1==-1 || b2==-1 ? a :
  b1<b2 ? (ints_get(s, (ints_len(s)==4194304?1090000:916096)+((b1/2)-1), 0)+1)*pk+(b2+1) :
  (b1+1)*pk+(ints_get(s, (ints_len(s)==4194304?1090000:916096)+((b2/2)-1), 0)+1);
/// Returns whether typed-record projection sh lca done.
fn tp_sh_lca_done(s:ints,res:int) -> bool =
  let pk=(ints_len(s)==4194304?32768:4096),r1=(res/pk)-1,r2=(res%pk)-1 in r1==r2 || r1==-1 || r2==-1;
/// Runs iteration for typed-record projection sh lca more.
fn tp_sh_lca_more(s:ints,res:int) -> int =
  tp_sh_lca_done(s,res) ? res : iterate(tp_sh_lca_step,224,res,s);
/// Runs iteration for typed-record projection sh lca.
fn tp_sh_lca(s:ints,b1:int,b2:int) -> int =
  b1==0 ? b2 : b2==0 ? b1 : b1==b2 ? b1 : b1==-1 || b2==-1 ? -1 :
  let pk=(ints_len(s)==4194304?32768:4096),res=tp_sh_lca_more(s,iterate(tp_sh_lca_step,32,(b1+1)*pk+(b2+1),s)) in
  let r1=(res/pk)-1,r2=(res%pk)-1 in
  r1==r2 ? r1 : -1;
/// Computes updated state for typed-record projection sh merge.
fn tp_sh_merge(s:ints,x:int,lo:int,id:int,blk:int) -> ints
ensures ints_len(result)==ints_len(s)
= x<lo || x>=id || ints_get(s, (ints_len(s)==4194304?1080000:914048)+(x-lo), 0)!=1 ? s :
  let xi=x-lo,old=ints_get(s, (ints_len(s)==4194304?1090000:916096)+xi, 0) in
  old==blk ? s : ints_set(s,(ints_len(s)==4194304?1090000:916096)+xi,tp_sh_lca(s,old,blk));
/// Computes updated state for typed-record projection sh merge j.
fn tp_sh_merge_j(s:ints,j:int,g:ints,id:int,lo:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_sh_merge(s,ints_get(g,9+26*(id-1)+(6+j),0),lo,id,ints_get(s,1040093,0));
/// Computes updated state for typed-record projection sh dom one.
fn tp_sh_dom_one(s:ints,i:int,g:ints,lo:int,root:int) -> ints
ensures ints_len(result)==ints_len(s)
= let idx=(root-lo)-i,id=lo+idx,d=ints_get(s, (ints_len(s)==4194304?1090000:916096)+idx, 0) in
  ints_get(s, (ints_len(s)==4194304?1080000:914048)+idx, 0)!=1 || (d==0 && ints_get(g,9+26*(id-1)+(0),0)!=67 && ints_get(g,9+26*(id-1)+(0),0)!=148 && ints_get(g,9+26*(id-1)+(0),0)!=150 && ints_get(g,9+26*(id-1)+(0),0)!=151 && (ints_get(g,9+26*(id-1)+(0),0)!=3 || ints_get(s, 911999, 0)!=0)) ? s :
  let k=ints_get(g,9+26*(id-1)+(0),0),ar=ints_get(g,9+26*(id-1)+(5),0),base=2*(idx+1),dd=(d==0 ? -1 : d) in
  tp_is_br(k)==1 ? (k==158 ? tp_sh_merge(s,ints_get(g,9+26*(id-1)+(6),0),lo,id,base) : tp_sh_merge(tp_sh_merge(k==5 ? tp_sh_merge(s,ints_get(g,9+26*(id-1)+(8),0),lo,id,base+1) : s,ints_get(g,9+26*(id-1)+(7),0),lo,id,k==20?base+1:base),ints_get(g,9+26*(id-1)+(6),0),lo,id,dd)) :
  iterate(tp_sh_merge_j,k==3||k==4||k==59||k==70||k==74||k==87||k==92||k==104||k==142||k==143||k==144||k==146||k==147||k==148||k==175?ar:(ar<3?ar:3),ints_set((k==67||k==148||k==150||k==151||(k==3&&ints_get(s,911999,0)==0))&&d==0?ints_set(s,(ints_len(s)==4194304?1090000:916096)+idx,-1):s,1040093,dd),g,id,lo);
/// Computes updated state for typed-record projection sh link one.
fn tp_sh_link_one(s:ints,i:int,span:int) -> ints
ensures ints_len(result)==ints_len(s)
= let idx=(span-1)-i,d=ints_get(s, (ints_len(s)==4194304?1090000:916096)+idx, 0) in
  ints_get(s, (ints_len(s)==4194304?1080000:914048)+idx, 0)!=1 || d==0 ? s :
  d==-1 ? ints_set(ints_set(s, (ints_len(s)==4194304?1100000:918144)+idx, ints_get(s, 10, 0)), 10, idx) :
  let slot=(ints_len(s)==4194304?1110000:920192)+(d-2) in
  ints_set(ints_set(s, (ints_len(s)==4194304?1100000:918144)+idx, ints_get(s, slot, 0)), slot, idx);
/// Computes updated state for typed-record projection sh push.
fn tp_sh_push(s:ints,kind:int,arg:int) -> ints
ensures ints_len(result)==ints_len(s)
= let sp=ints_get(s, 9, 0) in
  ints_get(s, 0, 0)!=1 || sp<0 || sp>=(ints_len(s)==4194304?4096:740) ? ints_set(s, 0, 0) :
  ints_set(ints_set(s, (ints_len(s)==4194304?1160000:10256)+sp, 8*arg+kind), 9, sp+1);
/// Computes updated state for typed-record projection sh push opt.
fn tp_sh_push_opt(s:ints,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= idx<0 ? s : tp_sh_push(s,0,idx);
/// Computes updated state for typed-record projection sh br push.
fn tp_sh_br_push(s:ints,idx:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_sh_push_opt(tp_sh_push(tp_sh_push(tp_sh_push_opt(tp_sh_push(tp_sh_push_opt(s,ints_get(s, (ints_len(s)==4194304?1100000:918144)+idx, 0)),3,idx),ints_get(s, (ints_len(s)==4194304?1110000:920192)+2*idx+1, 0)),2,idx),1,idx),ints_get(s, (ints_len(s)==4194304?1110000:920192)+2*idx, 0));
/// Computes updated state for typed-record projection sh arm end.
fn tp_sh_arm_end(s:ints,g:ints,lo:int,np:int,idx:int,arm:int) -> ints
ensures ints_len(result)==ints_len(s)
= let id=lo+idx,k=tf_n(g,id,0),l=ints_get(s, (ints_len(s)==4194304?1090000:916096)+idx, 0),z=l+1,sid=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+idx, 0) in
  arm==0 ?
    tf_tok(k==20 ? tf_t1(tf_t1(s,65,1),33,sid) : tp_le_copy(s,g,lo,np,tf_n(g,id,7),id),5,0,0,z) :
    tf_label_now(k==19 ? tf_t1(tf_t0(s,65),33,sid) : tp_le_copy(s,g,lo,np,tf_n(g,id,k==5?8:7),id),z);
/// Updates state for typed-record projection loop set.
fn tp_loop_set(s:ints,lc:int,lb:int,rs:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_set(ints_set(ints_set(s,980990,lc),980991,lb),980992,rs);
/// Computes updated state for typed-record projection loop enter2.
fn tp_loop_enter2(s:ints,arg:int,rs:int,lc:int,lb:int) -> ints
ensures ints_len(result)==ints_len(s)
= let pc=ints_get(s,980990,0),pb=ints_get(s,980991,0),pr=ints_get(s,980992,0),sb=(ints_len(s)==4194304?1130000:980000)+3*arg in
  let s1=ints_set(ints_set(ints_set(s,sb,pc),sb+1,pb),sb+2,pr) in
  let s2=ints_set(ints_set(tp_loop_set(s1,lc,lb,rs),4,lb),(ints_len(s1)==4194304?1090000:916096)+arg,lc) in
  let s4=tf_label_now(tf_t1(tf_t1(s2,66,0),33,rs),lc) in
  tp_sh_push_opt(tp_sh_push(tp_sh_push_opt(s4,ints_get(s4,(ints_len(s4)==4194304?1100000:918144)+arg,0)),4,arg),ints_get(s4,(ints_len(s4)==4194304?1110000:920192)+2*arg,0));
/// Computes updated state for typed-record projection loop enter.
fn tp_loop_enter(s:ints,arg:int,rs:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lc=ints_get(s,4,0)+1 in
  tp_loop_enter2(s,arg,rs,lc,lc+1);
/// Computes updated state for typed-record projection loop exit2.
fn tp_loop_exit2(s:ints,lc:int,lb:int,pc:int,pb:int,pr:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_loop_set(tf_label_now(tf_tok(s,12,0,0,lc),lb),pc,pb,pr);
/// Computes updated state for typed-record projection loop exit.
fn tp_loop_exit(s:ints,arg:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lc=ints_get(s,(ints_len(s)==4194304?1090000:916096)+arg,0),sb=(ints_len(s)==4194304?1130000:980000)+3*arg in
  tp_loop_exit2(s,lc,lc+1,ints_get(s,sb,0),ints_get(s,sb+1,0),ints_get(s,sb+2,0));
/// Computes updated state for typed-record projection sh exec.
fn tp_sh_exec(s:ints,g:ints,lo:int,np:int,kind:int,arg:int) -> ints
ensures ints_len(result)==ints_len(s)
= kind==0 ? (let __lv1083_0=lo+arg,__lv1083_1=ints_get(g,9+26*(__lv1083_0-1)+(0),0),__lv1083_2=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+arg, 0) in
  tp_is_br(__lv1083_1)==1 ? (__lv1083_1==158 ? tp_loop_enter(s,arg,__lv1083_2) :
    (let __lv1083_3=lo+arg,__lv1083_4=ints_get(g,9+26*(__lv1083_3-1)+(6),0),__lv1083_5=np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(__lv1083_4-lo), 0),__lv1083_6=ints_get(s, 4, 0)+1,__lv1083_7=__lv1083_6+1 in
    tp_sh_br_push(tf_tok(tf_t1(ints_set(ints_set(s, 4, __lv1083_7), (ints_len(s)==4194304?1090000:916096)+arg, __lv1083_6),32,__lv1083_5),4,0,0,__lv1083_6),arg))) :
  tp_sh_push_opt(tp_row_st(tp_op(s,g,__lv1083_0,np),ints_get(g,9+26*(__lv1083_0-1)+(1),0),__lv1083_2),ints_get(s, (ints_len(s)==4194304?1100000:918144)+arg, 0))) :
  kind==1 ? tp_sh_arm_end(s,g,lo,np,arg,0) :
  kind==2 ? tf_label_now(s,ints_get(s, (ints_len(s)==4194304?1090000:916096)+arg, 0)) :
  kind==3 ? tp_sh_arm_end(s,g,lo,np,arg,1) :
  kind==4 ? tp_loop_exit(s,arg) :
  ints_set(s, 0, 0);
/// Computes updated state for typed-record projection sh step.
fn tp_sh_step(s:ints,i:int,g:ints,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let sp=ints_get(s, 9, 0) in
  ints_get(s, 0, 0)!=1 || sp<=0 ? s :
  let fr=ints_get(s, (ints_len(s)==4194304?1160000:10256)+(sp-1), 0) in
  tp_sh_exec(ints_set(s,9,sp-1),g,lo,np,fr%8,fr/8);
/// Updates state for typed-record projection shbr end.
fn tp_shbr_end(s1:ints,g:ints,root:int,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s1)
= ints_get(s1, 9, 0)!=0 ? ints_set(s1, 0, 0) : tp_ld_root(s1,g,root,np+ints_get(s1, (ints_len(s1)==4194304?1070000:912000)+(root-lo), 0));
/// Computes updated state for typed-record projection shbr more.
fn tp_shbr_more(s:ints,g:ints,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(s, 0, 0)!=1 || ints_get(s, 9, 0)<=0 ? s : iterate(tp_sh_step,ints_len(s)==4194304?32768:4992,s,g,lo,np);
/// Updates state for typed-record projection shbr run.
fn tp_shbr_run(s1:ints,g:ints,root:int,lo:int,np:int) -> ints
ensures ints_len(result)==ints_len(s1)
= tp_shbr_end(tp_shbr_more(iterate(tp_sh_step,128,tp_sh_push_opt(ints_set(s1,9,0),ints_get(s1, 10, 0)),g,lo,np),g,lo,np),g,root,lo,np);
/// Updates state for typed-record projection shbr root.
fn tp_shbr_root(s:ints,g:ints,root:int,lo:int,span:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= tp_shbr_run(iterate(tp_sh_link_one,span,ints_set(ints_set(ints_set(ints_set(iterate(tp_fill,2*span,iterate(tp_sh_dom_one,span,ints_set(iterate(tp_fill,span,s,(ints_len(s)==4194304?1090000:916096),0),(ints_len(s)==4194304?1090000:916096)+(root-lo),-1),g,lo,root),(ints_len(s)==4194304?1110000:920192),-1),10,-1),980990,0),980991,0),980992,0),span),g,root,lo,np);
/// Computes updated state for typed-record projection root.
fn tp_root(s:ints,g:ints,root:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let lo=ints_get(s, 6, 0),span=root-lo+1 in
  iterate(tp_has_br_s,span,0,g,lo,s)==1 ? tp_shbr_root(s,g,root,lo,span,np) :
  tp_ld_root(iterate(tp_row,span,s,g,lo,np),g,root,np+ints_get(s, (ints_len(s)==4194304?1070000:912000)+(root-lo), 0));
/// Computes updated state for typed-record projection assign conditional.
fn tp_assign_if(s:ints,span:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(s, 5, 0)==1 ? iterate(tp_assign,span,s,g) : s;
/// Computes updated state for typed-record frontend prologue.
fn tf_prologue(s:ints,g:ints,f:int,np:int,cnt:int,pub:bool) -> ints ensures ints_len(result)==ints_len(s) =
 pub ? (iterate(tf_public_param,tf_f(g,f,2),iterate(tf_public_save,np,(tf_gate_b(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(tf_tok(s,307,np,cnt,0),1040064,ints_get(g, 7, 0)),1040065,tf_reg_sz(g,3)),1040066,tf_reg_sz(g,4)),1040067,tf_reg_sz(g,5)),1040068,tf_reg_sz(g,6)),1040069,tf_reg_sz(g,7)),1040070,ints_get(g, 8, 0)),f,g,ints_get(g, 5, 0),ints_get(g, 6, 0))),np),g,f,np)) : tf_tok(s,302,np,cnt,0);

/// Computes updated state for typed-record frontend tick blk.
fn tf_tick_blk(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= ints_get(s, 0, 0)!=1 || ints_get(s, 1, 0)==0 ? s : iterate(tf_tick,64,s,g);
/// Updates state for typed-record frontend body.
fn tf_body(s:ints,g:ints,f:int,root:int,np:int) -> ints ensures ints_len(result)==ints_len(s) =
 let pub=ints_get(s,1040080,0)!=0,own=ints_get(s,1040081,0)!=0,forced=ints_get(s,1040082,0)!=0,ok=ints_get(s, 5, 0)==1,cnt=ints_get(s, 7, 0) in
 ((forced && !ok) || (!own && ok && np+cnt>(ints_len(s)==4194304?8192:2048)) ? ints_set(s, 0, 0) :
 tf_done((forced || (!own && ok && np+cnt<=(ints_len(s)==4194304?8192:2048))) ? tp_root(tf_prologue(s,g,f,np,cnt,pub),g,root,np) : iterate(tf_tick_blk,8192,tf_node(tf_prologue(s,g,f,np,20,pub),root),g),own,tf_f(g,f,3)==5,f));
/// Computes updated state for typed-record frontend prep.
fn tf_prep(s:ints,g:ints,f:int,root:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let own=ints_get(s,1040081,0)!=0,forced=ints_get(s,1040082,0)!=0 in
  own && !forced ? tf_body(s,g,f,root,np) :
  let wc=(ints_len(s)==4194304?8192:2048),lo0=root>wc ? root-(wc-1) : 1,
      pr=f>1 ? tf_f(g,f-1,1) : 0,
      lo=(pr>=lo0 && pr<root) ? pr+1 : lo0,
      span=root-lo+1 in
  tf_body(tp_assign_if(iterate(tp_mark,span,ints_set(ints_set(ints_set(ints_set(ints_set(iterate(tp_fill,span,s,(ints_len(s)==4194304?1080000:914048),0), 5, 1), 6, lo), 7, 0), 911999, iterate(tp_any_br_s,span,0,g,lo)), (ints_len(s)==4194304?1080000:914048)+(root-lo), 1),g,root),span,g),g,f,root,np);
/// Computes updated state for typed-record frontend function continue.
fn tf_function_go(s:ints,g:ints,f:int,root:int,np:int) -> ints
ensures ints_len(result)==ints_len(s)
= let own=ints_get(s,1040081,0)!=0,forced=ints_get(s,1040082,0)!=0 in
  ints_get(s, 0, 0)!=1 ? s :
  root<1 || np<1 || np>24 || forced && (np!=1 || own || root>512) ? ints_set(tf_label_now(ints_set(s,3,f),f),0,0) :
  tf_prep(tf_label_now(ints_set(s,3,f),f),g,f,root,np);

/// Computes updated state for typed-record frontend function.
fn tf_function(s:ints,i:int,g:ints) -> ints
ensures ints_len(result)==ints_len(s)
= let f=i+1 in
  tf_function_go(ints_set(ints_set(ints_set(s,1040080,(f==ints_get(g, 3, 0) || (f==(ints_get(g, 3, 0)&65535) && tf_f(g,f,3)==3))?1:0),1040081,tf_f(g,f,3)==3?1:0),1040082,f==ints_get(g, 4, 0)?1:0),g,f,tf_f(g,f,1),tf_np(g,f));
/// Computes updated state for typed-record frontend fix byte.
fn tf_fix_b(s:ints,p:int,op:int,b:int,c:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = (op==0 || op==40 || op==54 || op==303) ?
     ints_set(op==303 ? ints_set(s,p+3,ints_get(s, 985000+c, 0)) : s,p+2,ints_get(s, 985000+b, 0)) :
   (op>=4 && op<=5 || op>=12 && op<=13) ?
     ints_set(s,p+3,ints_get(s, 985000+c, 0)) : s;
/// Computes updated state for typed-record frontend fix.
fn tf_fix(s:ints,i:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let p=(11008+5*i),op=ints_get(s, p, 0) in
   (op>13 ? (op!=40 && op!=54 && op!=303) : (op!=4 && op!=5 && op!=0 && op!=12 && op!=13)) ? s :
   (op==4 || op==5 || op==12 || op==13) ? ints_set(s,p+3,ints_get(s, 985000+ints_get(s, p+3, 0), 0)) :
   ints_set(op==303 ? ints_set(s,p+3,ints_get(s, 985000+ints_get(s, p+3, 0), 0)) : s,p+2,ints_get(s, 985000+ints_get(s, p+2, 0), 0));
/// Computes updated state for typed-record frontend finalize.
fn tf_finish(s:ints,entry:int,n:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = let count=ints_get(s, 2, 0),start=ints_get(s, (985000+entry), 0) in
   ints_get(s, 0, 0)!=1 || count<1 || start<0 || start>=count ? s :
   ints_set(ints_set(ints_set(ints_set(iterate(tf_fix,count,s), 11004, 91001), 11005, count), 11006, start), 11007, n);
/// Computes updated state for GS compiler lower owned layout source.
fn gs_lower_owned_layout_source(s:ints,g:ints) -> ints
 ensures ints_len(result)==ints_len(s)
 = let n=ints_get(g, 1, 0),f=ints_get(g, 2, 0),e0=ints_get(g, 3, 0),e=e0&65535,eff=e0>>16 in
   (ints_len(s)!=1048576 && ints_len(s)!=2097152 && ints_len(s)!=4194304) || ints_get(g, 0, 0)!=61101 ||
   n<1 || n>(ints_len(s)==4194304 ? 131072 : ints_len(s)==2097152 ? 65536 : 28500) || f<1 || f>(ints_len(s)==4194304 ? 8192 : ints_len(s)==2097152 ? 4095 : 2048) ||
   e!=f || eff<0 || eff>16383 || ints_len(g)<9 ||
   ints_len(g)>(ints_len(s)==4194304 ? 3700000 : ints_len(s)==2097152 ? 1850000 : 760000) || 9+26*n+44*f>ints_len(g) ? s :
   tf_finish(iterate(tf_function,f,iterate(tf_idx_fn_step,f,iterate(tp_fill,ints_len(s)==4194304 ? 16384 : 4096,ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),1,0),2,0),3,0),4,1000),8,iterate(tf_dyn_s,n,0,g)),ints_len(s)==4194304 ? 1048576 : 2064,0),g),g),e,f+(eff<<16));
