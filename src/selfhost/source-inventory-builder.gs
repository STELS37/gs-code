// Native GS source-to-inventory compiler (raw ASCII bytes -> 61423 inventory).
// Self-contained Stage 1 frontend enabling full 5-stage self-reproduction with zero Stage-0 seed.
fn ib_g(s:ints,i:int) -> int = ints_get(s,i,-1);
fn ib_fail(s:ints) -> ints = ints_set(s,0,0);
fn ib_alnum(c:int) -> bool = (c>=65&&c<=90)||(c>=97&&c<=122)||c==95||(c>=48&&c<=57);

fn ib_eq_step(ok:int,i:int,src:ints,a:int,b:int) -> int =
  ok==1&&ints_get(src,a+i,-1)==ints_get(src,b+i,-2) ? 1 : 0;
fn ib_eq(src:ints,a:int,al:int,b:int,bl:int) -> bool =
  al==bl&&iterate(ib_eq_step,al,1,src,a,b)==1;

fn ib_p2(src:ints,p:int) -> int = ints_get(src,p,-1)+128*ints_get(src,p+1,-1);
fn ib_p3(src:ints,p:int) -> int = ib_p2(src,p)+16384*ints_get(src,p+2,-1);
fn ib_kw(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p),a2=ib_p2(src,p) in
  l==2 ? (a2==14182 ? 10 : a2==14185 ? 12 : 1) :
  l==3 ? (a==1913580 ? 11 : a==1914729 ? 15 : 1) :
  l==4 ? (let c=ints_get(src,p+3,-1) in a==1931636&&c==101 ? 13 : a==1832930&&c==108 ? 16 : a==1914729&&c==115 ? 17 : 1) :
  l==5&&a==1781990&&ib_p2(src,p+3)==13043 ? 14 :
  l==8&&a==1864434&&ib_p3(src,p+3)==1881333&&ib_p2(src,p+6)==14821 ? 18 :
  l==7&&a==1898341&&ib_p3(src,p+3)==1669493&&ints_get(src,p+6,-1)==115 ? 19 : 1;

fn ib_is_text(src:ints,p:int,l:int) -> bool =
  l==4&&ib_p3(src,p)==1979124&&ints_get(src,p+3,-1)==116;
fn ib_is_seq(src:ints,p:int,l:int) -> bool =
  l==3&&ib_p3(src,p)==1864435;

fn ib_builtin(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  l==8&&a==1914729&&ib_p2(src,p+3)==12275 ?
    (let t=ib_p3(src,p+5) in t==1815276 ? 2 : t==1913575 ? 3 : t==1913587 ? 4 : 1) :
  l==11&&a==1914729&&ib_p2(src,p+3)==12275&&ib_p3(src,p+5)==1816547&&ib_p3(src,p+8)==1913059 ? 29 :
  l==7&&a==1669737&&ib_p3(src,p+3)==1913074&&ints_get(src,p+6,-1)==101 ? 5 :
  a==825845&&ints_get(src,p+3,-1)==95 ?
    (let t=ib_p3(src,p+4) in l==7&&t==1652577 ? 6 : l==6&&ib_p2(src,p+4)==14703 ? 7 : l==7&&t==1782899 ? 8 : l==7&&t==1881203 ? 9 : l==7&&t==1882104 ? 18 : l==7&&t==1914862 ? 19 : l==7&&t==1651297 ? 20 : l==7&&t==1620723 ? 22 : l==7&&t==1784557 ? 24 : l==8&&t==1914866&&ints_get(src,p+7,-1)==114 ? 25 : l==8&&t==1914866&&ints_get(src,p+7,-1)==108 ? 26 : l==13&&t==1914866&&ints_get(src,p+7,-1)==108&&ints_get(src,p+8,-1)==95&&ib_p3(src,p+9)==1732848&&ints_get(src,p+12,-1)==114 ? 27 : l==10&&t==1784557&&ib_p3(src,p+7)==1733727 ? 28 : 1) :
  a==1979124&&ib_p2(src,p+3)==12276 ?
    (let t=ib_p3(src,p+5) in
      l==8&&t==1815276 ? 10 :
      l==7&&ib_p2(src,p+5)==14945 ? 11 :
      l==8&&t==1913575 ? 12 :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 13 :
      l==10&&t==1734259&&ib_p2(src,p+8)==13027 ? 14 : 1) :
  l==3&&a==825845 ? 23 :
  l==3&&a==1864435 ? 15 :
  a==1864435&&ints_get(src,p+3,-1)==95 ?
    (let t=ib_p3(src,p+4) in l==7&&t==1815276 ? 16 : l==7&&t==1913575 ? 17 : 1) : 1;

// Token emission at 368000 + 3*ti
fn ib_tok(s:ints,k:int,p:int,l:int) -> ints =
  let tc=ib_g(s,2),at=368000+3*tc in
  ib_g(s,0)!=1||tc>=60762 ? ib_fail(s) :
  ints_set(ints_set(ints_set(ints_set(s,at,k),at+1,p),at+2,l),2,tc+1);

fn ib_lex_start(s:ints,i:int,c:int) -> ints =
  c==32||c==9||c==10||c==13 ? ints_set(s,4,0) :
  (c>=65&&c<=90)||(c>=97&&c<=122)||c==95 ? ints_set(ints_set(s,4,1),19,i) :
  c>=48&&c<=57 ? ints_set(ints_set(s,4,2),19,i) :
  c==47 ? ints_set(s,4,4) :
  c==34 ? ints_set(ints_set(s,4,6),19,i) :
  c==45||c==61||c==33||c==60||c==62||c==124||c==38 ? ints_set(ints_set(s,4,5),19,c) :
  let op=c==40 ? 20 : c==41 ? 21 : c==44 ? 22 : c==58 ? 23 : c==59 ? 24 : c==63 ? 27 : c==43 ? 36 : c==42 ? 38 : 0 in
  op>0 ? ib_tok(ints_set(s,4,0),op,i,1) : ib_fail(s);

fn ib_lex_flush_op(s:ints,i:int,c:int,prev:int) -> ints =
  prev==45&&c==62 ? ib_tok(ints_set(s,4,0),25,i-1,2) :
  prev==61&&c==61 ? ib_tok(ints_set(s,4,0),30,i-1,2) :
  prev==33&&c==61 ? ib_tok(ints_set(s,4,0),31,i-1,2) :
  prev==60&&c==61 ? ib_tok(ints_set(s,4,0),33,i-1,2) :
  prev==62&&c==61 ? ib_tok(ints_set(s,4,0),35,i-1,2) :
  prev==124&&c==124 ? ib_tok(ints_set(s,4,0),28,i-1,2) :
  prev==38&&c==38 ? ib_tok(ints_set(s,4,0),29,i-1,2) :
  let k=prev==45 ? 37 : prev==61 ? 26 : prev==33 ? 39 : prev==60 ? 32 : prev==62 ? 34 : 0 in
  k==0 ? ib_fail(s) : ib_lex_start(ib_tok(ints_set(s,4,0),k,i-1,1),i,c);

fn ib_lex_byte(s:ints,i:int,src:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  let st=ib_g(s,4),c=ints_get(src,i,0),p=ib_g(s,19) in
  st==3 ? (c==10 ? ints_set(s,4,0) : s) :
  st==4 ? (c==47 ? ints_set(s,4,3) : ib_fail(s)) :
  st==6 ? (c==92 ? ints_set(s,4,7) : c==34 ? ib_tok(ints_set(s,4,0),3,p,i-p+1) : s) :
  st==7 ? ints_set(s,4,6) :
  st==1 ? (ib_alnum(c) ? s : ib_lex_start(ib_tok(ints_set(s,4,0),ib_kw(src,p,i-p),p,i-p),i,c)) :
  st==2 ? (c>=48&&c<=57 ? s : ib_lex_start(ib_tok(ints_set(s,4,0),2,p,i-p),i,c)) :
  st==5 ? ib_lex_flush_op(s,i,c,p) :
  ib_lex_start(s,i,c);

fn ib_lex_end(s:ints,src:ints,n:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let st=ib_g(s,4),p=ib_g(s,19) in
  st==0||st==3 ? s :
  st==1 ? ib_tok(ints_set(s,4,0),ib_kw(src,p,n-p),p,n-p) :
  st==2 ? ib_tok(ints_set(s,4,0),2,p,n-p) :
  st==5 ? ib_lex_flush_op(s,n,32,p) : ib_fail(s);

// Function table scan at 110000 + 32*fi
fn ib_type_code(tk:int) -> int = tk==15 ? 1 : tk==16 ? 2 : tk==17 ? 4 : 0;
fn ib_type_code_src(src:ints,tk:int,tp:int,tl:int) -> int =
  tk==1&&ib_is_text(src,tp,tl) ? 5 : tk==1&&ib_is_seq(src,tp,tl) ? 6 : ib_type_code(tk);

fn ib_pt_at(fi:int,k:int) -> int = k<12 ? 342000+48*fi+8+k : 315000+8*fi+(k-12);
fn ib_pp_at(fi:int,k:int) -> int = k<12 ? 342000+48*fi+20+k : 319096+8*fi+(k-12);
fn ib_pl_at(fi:int,k:int) -> int = k<12 ? 342000+48*fi+32+k : 323192+8*fi+(k-12);
fn ib_scan_tok(s:ints,ti:int,src:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  let st=ib_g(s,20),tk=ib_g(s,368000+3*ti),tp=ib_g(s,368001+3*ti),tl=ib_g(s,368002+3*ti),
      fc=ib_g(s,5),fb=342000+48*fc,ar=ib_g(s,fb+2) in
  st==0 ? (tk==10&&fc<512 ? ints_set(ints_set(ints_set(s,fb+2,0),fb+6,0),20,1) : ib_fail(s)) :
  st==1 ? (tk==1 ? ints_set(ints_set(ints_set(ints_set(s,fb,tp),fb+1,tl),fb+7,fc+2),20,2) : ib_fail(s)) :
  st==2 ? (tk==20 ? ints_set(s,20,3) : ib_fail(s)) :
  st==3 ? (tk==21 ? ints_set(s,20,6) : tk==1 ? (ar<20 ? ints_set(ints_set(ints_set(s,ib_pp_at(fc,ar),tp),ib_pl_at(fc,ar),tl),20,4) : ints_set(s,20,4)) : ib_fail(s)) :
  st==4 ? (tk==23 ? ints_set(s,20,5) : ib_fail(s)) :
  st==5 ? (let tc=ib_type_code_src(src,tk,tp,tl),nx=tc==6 ? 11 : 7 in
    ar<20 ? ints_set(ints_set(ints_set(s,ib_pt_at(fc,ar),tc),fb+2,ar+1),20,nx) : ints_set(ints_set(s,fb+2,ar+1),20,nx)) :
  st==11 ? (tk==21 ? ints_set(s,20,7) : s) :
  st==7 ? (tk==22 ? ints_set(s,20,3) : tk==21 ? ints_set(s,20,6) : ib_fail(s)) :
  st==6 ? (tk==25 ? ints_set(s,20,8) : ib_fail(s)) :
  st==8 ? (let tc=ib_type_code_src(src,tk,tp,tl),nx=tc==6 ? 12 : 9 in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,fb+3,tc),fb+4,0),21,0),26,0),28,0),20,nx)) :
  st==12 ? (tk==21 ? ints_set(s,20,9) : s) :
  st==9 ? (let pd=ib_g(s,21),ld=ib_g(s,28) in
    tk==20 ? ints_set(s,21,pd+1) :
    tk==21 ? ints_set(s,21,pd>0 ? pd-1 : 0) :
    tk==11&&pd==0 ? ints_set(s,28,ld+1) :
    tk==12&&pd==0 ? ints_set(s,28,ld>0 ? ld-1 : 0) :
    tk==19&&pd==0 ? ints_set(s,26,1) :
    tk==30&&pd==0&&ib_g(s,26)==1&&ib_g(s,fb+4)==0 ? ints_set(s,fb+4,ti+1) :
    tk==26&&pd==0&&ld==0 ? ints_set(ints_set(s,fb+4,ti+1),20,10) :
    tk==24&&pd==0 ? ints_set(ints_set(ints_set(s,fb+5,ib_g(s,fb+4)>0 ? ti : 0),5,fc+1),20,0) : s) :
  st==10 ? (tk==24 ? ints_set(ints_set(ints_set(s,fb+5,ti),5,fc+1),20,0) : s) :
  ib_fail(s);

// Lookups & queue (always pass ints as parameter, never ints_set directly into iterate or int-returning fn)
fn ib_find_fn_step(found:int,fi:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let fb=342000+48*fi in
  ib_eq(src,ib_g(s,fb),ib_g(s,fb+1),ib_g(s,22),ib_g(s,23)) ? fi : -1;
fn ib_find_fn_go(s:ints,src:ints) -> int =
  iterate(ib_find_fn_step,ib_g(s,5),-1,s,src);

fn ib_find_param_step(found:int,k:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let fb=342000+48*ib_g(s,10) in
  ib_eq(src,ib_g(s,ib_pp_at(ib_g(s,10),k)),ib_g(s,ib_pl_at(ib_g(s,10),k)),ib_g(s,22),ib_g(s,23)) ? k : -1;
fn ib_find_param_go(s:ints,src:ints) -> int =
  let fb=342000+48*ib_g(s,10) in
  iterate(ib_find_param_step,ib_g(s,fb+2),-1,s,src);

fn ib_find_env_step(found:int,k:int,s:ints,src:ints) -> int =
  let eb=340000+3*k in
  ib_eq(src,ib_g(s,eb),ib_g(s,eb+1),ib_g(s,22),ib_g(s,23)) ? ib_g(s,eb+2) : found;
fn ib_find_env_go(s:ints,src:ints) -> int =
  iterate(ib_find_env_step,ib_g(s,16),0,s,src);

fn ib_queue_fn(s:ints,fi:int) -> ints =
  let fb=342000+48*fi,qc=ib_g(s,6) in
  fi<0||fi>=ib_g(s,5) ? ib_fail(s) :
  ib_g(s,fb+6)==1 ? s :
  qc>=512 ? ib_fail(s) :
  ints_set(ints_set(ints_set(s,fb+6,1),367000+qc,fi),6,qc+1);

// Row & stack helpers
fn ib_vpush(s:ints,r:int) -> ints =
  let sp=ib_g(s,14) in
  sp>=1024 ? ib_fail(s) : ints_set(ints_set(s,333000+sp,r),14,sp+1);

fn ib_opush(s:ints,tag:int,a1:int,a2:int,a3:int) -> ints =
  let sp=ib_g(s,15),at=335000+4*sp in
  sp>=1024 ? ib_fail(s) :
  ints_set(ints_set(ints_set(ints_set(ints_set(s,at,tag),at+1,a1),at+2,a2),at+3,a3),15,sp+1);

fn ib_zero_at(s:ints,k:int,base:int) -> ints = ints_set(s,base+k,0);

fn ib_row_alloc(s:ints,t:int,w1:int,w2:int,w3:int,w4:int) -> ints =
  let nr=ib_g(s,17),oc=ib_g(s,8) in
  ib_g(s,0)!=1||nr>=4096||oc+11>315000 ? ib_fail(s) :
  ib_vpush(ints_set(ints_set(ints_set(
    iterate(ib_zero_at,6,ints_set(ints_set(ints_set(ints_set(ints_set(s,oc,t),oc+1,w1),oc+2,w2),oc+3,w3),oc+4,w4),oc+5),
    17,nr+1),9,ib_g(s,9)+1),8,oc+11),nr+1);

// Decimal literal -> 8 little-endian bytes at row+3..row+10 (no / or %)
fn ib_q256(v:int) -> int =
  let q3=v>=2048 ? 8 : 0,r3=v-256*q3,
      q2=r3>=1024 ? 4 : 0,r2=r3-256*q2,
      q1=r2>=512 ? 2 : 0,r1=r2-256*q1,
      q0=r1>=256 ? 1 : 0 in q3+q2+q1+q0;

fn ib_dec_carry(s:ints,k:int,base:int) -> ints =
  let v=10*ib_g(s,base+k)+ib_g(s,24),q=ib_q256(v) in
  ints_set(ints_set(s,base+k,v-256*q),24,q);

fn ib_dec_digit(s:ints,i:int,src:ints,start:int) -> ints =
  let d=ints_get(src,start+i,48)-48,base=ib_g(s,25) in
  iterate(ib_dec_carry,8,ints_set(s,24,d),base);

fn ib_emit_int_go(s:ints,src:ints,p:int,l:int,oc:int) -> ints =
  ib_g(s,0)!=1 ? s : iterate(ib_dec_digit,l,ints_set(s,25,oc+3),src,p);

fn ib_emit_int(s:ints,src:ints,p:int,l:int) -> ints =
  let oc=ib_g(s,8) in
  ib_emit_int_go(ib_row_alloc(s,2,0,0,0,0),src,p,l,oc);

// Operator precedence & reduction
fn ib_prec(tk:int) -> int =
  tk==28 ? 10 : tk==29 ? 20 : tk==30||tk==31 ? 30 :
  tk>=32&&tk<=35 ? 40 : tk==36||tk==37 ? 50 : tk==38 ? 60 : 0;

fn ib_bin_tag(tk:int) -> int =
  tk==36 ? 3 : tk==37 ? 4 : tk==38 ? 5 :
  tk==32 ? 7 : tk==33 ? 8 : tk==34 ? 9 : tk==35 ? 10 :
  tk==30 ? 11 : tk==31 ? 12 : tk==29 ? 13 : tk==28 ? 14 : 0;

fn ib_reduce_one(s:ints,min_prec:int) -> ints =
  let osp=ib_g(s,15),vsp=ib_g(s,14) in
  ib_g(s,0)!=1||osp<=0 ? s :
  let at=335000+4*(osp-1),tag=ib_g(s,at),a1=ib_g(s,at+1),a2=ib_g(s,at+2) in
  tag==1&&a2>=min_prec ? (
    vsp<2 ? ib_fail(s) :
    let r2=ib_g(s,333000+vsp-1),r1=ib_g(s,333000+vsp-2) in
    ib_row_alloc(ints_set(ints_set(s,15,osp-1),14,vsp-2),ib_bin_tag(a1),r1,r2,0,0)
  ) :
  tag==2 ? (
    vsp<1 ? ib_fail(s) :
    let r1=ib_g(s,333000+vsp-1),rt=a1==37 ? 6 : 15 in
    ib_row_alloc(ints_set(ints_set(s,15,osp-1),14,vsp-1),rt,r1,0,0,0)
  ) :
  tag==6&&min_prec==0 ? (
    vsp<1 ? ib_fail(s) :
    let r3=ib_g(s,333000+vsp-1) in
    ib_row_alloc(ints_set(ints_set(s,15,osp-1),14,vsp-1),16,a1,a2,r3,0)
  ) :
  tag==8&&min_prec==0 ? ints_set(ints_set(s,15,osp-1),16,a1) : s;

fn ib_reduce_step(s:ints,k:int,min_prec:int) -> ints = ib_reduce_one(s,min_prec);
fn ib_reduce(s:ints,min_prec:int) -> ints = iterate(ib_reduce_step,64,s,min_prec);

// Call emission on ')'
fn ib_copy_arg(s:ints,k:int,base:int,vbase:int) -> ints =
  ints_set(s,base+k,ib_g(s,vbase+k));

fn ib_emit_call_ext2(s:ints,argc:int,oc2:int,vb:int) -> ints =
  let nr=ib_g(s,17),oc3=oc2+11 in
  ib_g(s,0)!=1||argc<=18 ? s :
  nr>=4096||oc3+11>315000 ? ib_fail(s) :
  iterate(ib_copy_arg,argc-18,
    ints_set(ints_set(ints_set(iterate(ib_zero_at,11,s,oc3),17,nr+1),9,ib_g(s,9)+1),8,oc3+11),
    oc3+1,vb+18);

fn ib_emit_call_ext(s:ints,argc:int,oc:int,vb:int) -> ints =
  let nr=ib_g(s,17),oc2=oc+11,c2=argc<=18 ? argc-8 : 10 in
  ib_g(s,0)!=1||argc<=8 ? s :
  nr>=4096||oc2+11>315000 ? ib_fail(s) :
  ib_emit_call_ext2(
    iterate(ib_copy_arg,c2,
      ints_set(ints_set(ints_set(iterate(ib_zero_at,11,s,oc2),17,nr+1),9,ib_g(s,9)+1),8,oc2+11),
      oc2+1,vb+8),
    argc,oc2,vb);

fn ib_emit_call_go(s:ints,argc:int,oc:int,vb:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let c1=argc<=8 ? argc-1 : 7 in
  ib_emit_call_ext(iterate(ib_copy_arg,c1,s,oc+4,vb+1),argc,oc,vb);

fn ib_f255(s:ints,k:int,b:int) -> ints = ints_set(s,b+k,255);
fn ib_neg1_go(s:ints,oc:int) -> ints = iterate(ib_f255,8,s,oc+3);
fn ib_neg1(s:ints) -> ints = let oc=ib_g(s,8) in ib_neg1_go(ib_row_alloc(s,2,0,0,0,0),oc);
fn ib_u32m_go(s:ints,oc:int) -> ints = iterate(ib_f255,4,s,oc+3);
fn ib_u32m(s:ints) -> ints = let oc=ib_g(s,8) in ib_u32m_go(ib_row_alloc(s,2,0,0,0,0),oc);

fn ib_emit_call(s:ints,ck:int,callee:int,argc:int) -> ints =
  let vsp=ib_g(s,14),vb=333000+vsp-argc,oc=ib_g(s,8) in
  vsp<argc||argc<1 ? ib_fail(s) :
  ck==15 ? ib_row_alloc(ints_set(s,14,vsp-argc),30,argc,0,0,0) :
  ck==21 ? ib_row_alloc(ints_set(s,14,vsp-argc),42,argc,argc==1?ib_g(s,vb):0,0,0) :
  ck==29 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-2),43,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  argc>20 ? ib_fail(s) :
  ck==2 ? (argc!=1 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-1),25,ib_g(s,vb),0,0,0)) :
  ck==10 ? (argc!=1 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-1),44,ib_g(s,vb),0,0,0)) :
  ck==16 ? (argc!=1 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-1),31,ib_g(s,vb),0,0,0)) :
  ck==13 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-2),28,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==14 ? (argc!=3 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-3),29,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==17 ? (argc!=3 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-3),32,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==3 ? (argc!=3 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-3),26,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==12 ? (argc!=3 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-3),45,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==11 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),neg1=ib_g(s,17)+1,s1=ib_neg1(ints_set(s,14,vsp-2)) in
    ib_row_alloc(ints_set(s1,14,vsp-2),45,a0,a1,neg1,0)) :
  ck==4 ? (argc!=3 ? ib_fail(s) : ib_row_alloc(ints_set(s,14,vsp-3),23,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck>=6&&ck<=9 ? (argc!=2 ? ib_fail(s) :
    let t=ck==6 ? 36 : ck==7 ? 37 : ck==8 ? 38 : 27 in
    ib_row_alloc(ints_set(s,14,vsp-2),t,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==18 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),r0=ib_g(s,17)+1,r1=r0+1,
        s1=ib_row_alloc(ints_set(s,14,vsp-2),37,a0,a1,0,0),
        s2=ib_row_alloc(ints_set(s1,14,vsp-2),36,a0,a1,0,0) in
    ib_row_alloc(ints_set(s2,14,vsp-2),4,r0,r1,0,0)) :
  ck==19 ? (argc!=1 ? ib_fail(s) :
    let a0=ib_g(s,vb),rm=ib_g(s,17)+1,ra=rm+1,
        s1=ib_u32m(ints_set(s,14,vsp-1)),
        s2=ib_row_alloc(ints_set(s1,14,vsp-1),36,a0,rm,0,0) in
    ib_row_alloc(ints_set(s2,14,vsp-1),4,rm,ra,0,0)) :
  ck==20 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),rs=ib_g(s,17)+1,rm=rs+1,
        s1=ib_row_alloc(ints_set(s,14,vsp-2),3,a0,a1,0,0),
        s2=ib_u32m(ints_set(s1,14,vsp-2)) in
    ib_row_alloc(ints_set(s2,14,vsp-2),36,rs,rm,0,0)) :
  ck==22 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),rs=ib_g(s,17)+1,rm=rs+1,
        s1=ib_row_alloc(ints_set(s,14,vsp-2),4,a0,a1,0,0),
        s2=ib_u32m(ints_set(s1,14,vsp-2)) in
    ib_row_alloc(ints_set(s2,14,vsp-2),36,rs,rm,0,0)) :
  ck==23 ? (argc!=1 ? ib_fail(s) :
    let a0=ib_g(s,vb),rm=ib_g(s,17)+1,
        s1=ib_u32m(ints_set(s,14,vsp-1)) in
    ib_row_alloc(ints_set(s1,14,vsp-1),36,a0,rm,0,0)) :
  ck==24 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),rs=ib_g(s,17)+1,rm=rs+1,
        s1=ib_row_alloc(ints_set(s,14,vsp-2),5,a0,a1,0,0),
        s2=ib_u32m(ints_set(s1,14,vsp-2)) in
    ib_row_alloc(ints_set(s2,14,vsp-2),36,rs,rm,0,0)) :
  ck==25 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),r0=ib_g(s,17)+1,
        s1=ib_u32m(ints_set(s,14,vsp-2)),
        s2=ib_row_alloc(ints_set(s1,14,vsp-2),36,a0,r0,0,0),
        s3=ib_emit_u12(ints_set(s2,14,vsp-2),31),
        s4=ib_row_alloc(ints_set(s3,14,vsp-2),36,a1,r0+2,0,0),
        s5=ib_emit_u12(ints_set(s4,14,vsp-2),32),
        s6=ib_row_alloc(ints_set(s5,14,vsp-2),4,r0+4,r0+3,0,0),
        s7=ib_row_alloc(ints_set(s6,14,vsp-2),36,r0+5,r0+2,0,0),
        s8=ib_row_alloc(ints_set(s7,14,vsp-2),27,r0+1,r0+3,0,0),
        s9=ib_row_alloc(ints_set(s8,14,vsp-2),38,r0+1,r0+6,0,0),
        s10=ib_row_alloc(ints_set(s9,14,vsp-2),37,r0+7,r0+8,0,0) in
    ib_row_alloc(ints_set(s10,14,vsp-2),36,r0+9,r0,0,0)) :
  ck==26 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),r0=ib_g(s,17)+1,
        s1=ib_u32m(ints_set(s,14,vsp-2)),
        s2=ib_row_alloc(ints_set(s1,14,vsp-2),36,a0,r0,0,0),
        s3=ib_emit_u12(ints_set(s2,14,vsp-2),31),
        s4=ib_row_alloc(ints_set(s3,14,vsp-2),36,a1,r0+2,0,0),
        s5=ib_emit_u12(ints_set(s4,14,vsp-2),32),
        s6=ib_row_alloc(ints_set(s5,14,vsp-2),4,r0+4,r0+3,0,0),
        s7=ib_row_alloc(ints_set(s6,14,vsp-2),36,r0+5,r0+2,0,0),
        s8=ib_row_alloc(ints_set(s7,14,vsp-2),38,r0+1,r0+3,0,0),
        s9=ib_row_alloc(ints_set(s8,14,vsp-2),27,r0+1,r0+6,0,0),
        s10=ib_row_alloc(ints_set(s9,14,vsp-2),37,r0+7,r0+8,0,0) in
    ib_row_alloc(ints_set(s10,14,vsp-2),36,r0+9,r0,0,0)) :
  ck==27 ? (argc!=3 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),a2=ib_g(s,vb+2),r0=ib_g(s,17)+1,
        s1=ib_u32m(ints_set(s,14,vsp-3)),
        s2=ib_row_alloc(ints_set(s1,14,vsp-3),36,a0,r0,0,0),
        s3=ib_row_alloc(ints_set(s2,14,vsp-3),36,a1,r0,0,0),
        s4=ib_emit_u12(ints_set(s3,14,vsp-3),31),
        s5=ib_row_alloc(ints_set(s4,14,vsp-3),36,a2,r0+3,0,0),
        s6=ib_emit_u12(ints_set(s5,14,vsp-3),32),
        s7=ib_row_alloc(ints_set(s6,14,vsp-3),36,a2,r0+5,0,0),
        s8=ib_emit_u12(ints_set(s7,14,vsp-3),0),
        s9=ib_row_alloc(ints_set(s8,14,vsp-3),11,r0+6,r0+7,0,0),
        s10=ib_row_alloc(ints_set(s9,14,vsp-3),16,r0+8,r0+1,r0+2,0),
        s11=ib_row_alloc(ints_set(s10,14,vsp-3),16,r0+8,r0+2,r0+1,0),
        s12=ib_row_alloc(ints_set(s11,14,vsp-3),11,r0+4,r0+7,0,0),
        s13=ib_row_alloc(ints_set(s12,14,vsp-3),4,r0+5,r0+4,0,0),
        s14=ib_row_alloc(ints_set(s13,14,vsp-3),38,r0+9,r0+4,0,0),
        s15=ib_row_alloc(ints_set(s14,14,vsp-3),27,r0+10,r0+12,0,0),
        s16=ib_row_alloc(ints_set(s15,14,vsp-3),37,r0+13,r0+14,0,0),
        s17=ib_row_alloc(ints_set(s16,14,vsp-3),36,r0+15,r0,0,0) in
    ib_row_alloc(ints_set(s17,14,vsp-3),16,r0+11,r0+9,r0+16,0)) :
  ck==28 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),r0=ib_g(s,17)+1,
        s1=ib_u32m(ints_set(s,14,vsp-2)),
        s2=ib_emit_u16m(ints_set(s1,14,vsp-2)),
        s3=ib_emit_u12(ints_set(s2,14,vsp-2),16),
        s4=ib_row_alloc(ints_set(s3,14,vsp-2),36,a0,r0+1,0,0),
        s5=ib_row_alloc(ints_set(s4,14,vsp-2),36,a0,r0,0,0),
        s6=ib_row_alloc(ints_set(s5,14,vsp-2),27,r0+4,r0+2,0,0),
        s7=ib_row_alloc(ints_set(s6,14,vsp-2),36,a1,r0+1,0,0),
        s8=ib_row_alloc(ints_set(s7,14,vsp-2),36,a1,r0,0,0),
        s9=ib_row_alloc(ints_set(s8,14,vsp-2),27,r0+7,r0+2,0,0),
        s10=ib_row_alloc(ints_set(s9,14,vsp-2),5,r0+3,r0+6,0,0),
        s11=ib_row_alloc(ints_set(s10,14,vsp-2),5,r0+3,r0+8,0,0),
        s12=ib_row_alloc(ints_set(s11,14,vsp-2),5,r0+5,r0+6,0,0),
        s13=ib_row_alloc(ints_set(s12,14,vsp-2),5,r0+5,r0+8,0,0),
        s14=ib_row_alloc(ints_set(s13,14,vsp-2),27,r0+9,r0+2,0,0),
        s15=ib_row_alloc(ints_set(s14,14,vsp-2),36,r0+10,r0+1,0,0),
        s16=ib_row_alloc(ints_set(s15,14,vsp-2),36,r0+11,r0+1,0,0),
        s17=ib_row_alloc(ints_set(s16,14,vsp-2),3,r0+13,r0+14,0,0),
        s18=ib_row_alloc(ints_set(s17,14,vsp-2),3,r0+16,r0+15,0,0),
        s19=ib_row_alloc(ints_set(s18,14,vsp-2),27,r0+17,r0+2,0,0),
        s20=ib_row_alloc(ints_set(s19,14,vsp-2),27,r0+10,r0+2,0,0),
        s21=ib_row_alloc(ints_set(s20,14,vsp-2),27,r0+11,r0+2,0,0),
        s22=ib_row_alloc(ints_set(s21,14,vsp-2),3,r0+12,r0+19,0,0),
        s23=ib_row_alloc(ints_set(s22,14,vsp-2),3,r0+21,r0+20,0,0) in
    ib_row_alloc(ints_set(s23,14,vsp-2),3,r0+22,r0+18,0,0)) :
  let t=ck==5 ? 61 : 19,sym=ib_g(s,342000+48*callee+7),a0=ib_g(s,vb) in
  ib_emit_call_go(ib_row_alloc(ints_set(s,14,vsp-argc),t,sym,argc,a0,0),argc,oc,vb);


// Sparse ints_get(ints(...), idx, def) lowering (pool at s[329000..119999], ptr at s[27])
fn ib_emit_u16m(s:ints) -> ints =
  let oc=ib_g(s,8) in
  ints_set(ints_set(ib_row_alloc(s,2,0,0,0,0),oc+3,255),oc+4,255);

fn ib_emit_u12(s:ints,v:int) -> ints =
  let q=ib_q256(v),r=v-256*q,oc=ib_g(s,8) in
  ints_set(ints_set(ib_row_alloc(s,2,0,0,0,0),oc+3,r),oc+4,q);

fn ib_ints_is_zero(s:ints,r:int) -> bool =
  let o=ib_g(s,8)-11 in
  r==ib_g(s,17)&&ib_g(s,o)==2&&ib_g(s,o+3)==0&&ib_g(s,o+4)==0&&ib_g(s,o+5)==0&&
  ib_g(s,o+6)==0&&ib_g(s,o+7)==0&&ib_g(s,o+8)==0&&ib_g(s,o+9)==0&&ib_g(s,o+10)==0;

fn ib_ints_close(s:ints,base:int,nm:int,nnz:int,ti:int) -> ints =
  let osp=ib_g(s,15),vsp=ib_g(s,14) in
  vsp>=1024 ? ib_fail(s) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    base-2,nm),base-1,nnz),27,base+2*nnz),15,osp-1),333000+vsp,0),14,vsp+1),11,ti+1),13,1);

fn ib_ints_save(s:ints,at:int,base:int,m:int,nz:int,r:int,close:int,ti:int) -> ints =
  let z=ib_ints_is_zero(s,r),nnz=z ? nz : nz+1,nm=m+1,vsp=ib_g(s,14) in
  !z&&base+2*nz+2>=332000 ? ib_fail(s) :
  let s0=ints_set(s,14,vsp-1),
      s1=z ? s0 : ints_set(ints_set(s0,base+2*nz,m),base+2*nz+1,r) in
  close==0 ?
    ints_set(ints_set(ints_set(ints_set(s1,at+2,nm),at+3,nnz),11,ti+1),13,0) :
    ib_ints_close(s1,base,nm,nnz,ti);

fn ib_vpop1(s:ints) -> ints = ints_set(s,14,ib_g(s,14)-1);

fn ib_ints_emit_step(s:ints,j:int,base:int,idx:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let vsp=ib_g(s,14),acc=ib_g(s,333000+vsp-1),
      k=ib_g(s,base+2*j),rv=ib_g(s,base+2*j+1),rk=ib_g(s,17)+1 in
  ib_row_alloc(ib_vpop1(ib_row_alloc(ib_vpop1(ib_emit_u12(ints_set(s,14,vsp-1),k)),11,idx,rk,0,0)),16,rk+1,rv,acc,0);

fn ib_ints_finish_bounds(s:ints,idx:int,def:int,m:int,acc:int) -> ints =
  let r0=ib_g(s,17)+1 in
  ib_row_alloc(ib_vpop1(
    ib_row_alloc(ib_vpop1(
      ib_row_alloc(ib_vpop1(
        ib_row_alloc(ib_vpop1(
          ib_emit_u12(ib_vpop1(ib_emit_u12(s,0)),m)),
        7,idx,r0,0,0)),
      10,idx,r0+1,0,0)),
    14,r0+2,r0+3,0,0)),
  16,r0+4,def,acc,0);

fn ib_ints_finish_go_after(s:ints,idx:int,def:int,m:int) -> ints =
  let vsp=ib_g(s,14),acc=ib_g(s,333000+vsp-1) in
  ib_ints_finish_bounds(ints_set(s,14,vsp-1),idx,def,m,acc);

fn ib_ints_finish_go(s:ints,base:int,idx:int,def:int,m:int,nz:int) -> ints =
  ib_ints_finish_go_after(iterate(ib_ints_emit_step,nz,ib_emit_u12(s,0),base,idx),idx,def,m);

fn ib_ints_finish_get(s:ints,base:int,m:int,nz:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<3 ? ib_fail(s) :
  let idx=ib_g(s,333000+vsp-2),def=ib_g(s,333000+vsp-1),s0=ints_set(s,14,vsp-3) in
  m==0 ? ib_vpush(s0,def) : ib_ints_finish_go(s0,base,idx,def,m,nz);

// Expression parser steps (prefix & infix)
fn ib_parse_iter(s:ints,src:ints,ti:int) -> ints =
  let sfi=ib_find_fn_go(s,src) in
  sfi<0 ? ib_fail(s) : ints_set(ints_set(ib_opush(ib_queue_fn(s,sfi),4,5,sfi,0),11,ti+4),13,0);

fn ib_parse_ident_go(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let nextk=ti+1<ib_g(s,12) ? ib_g(s,368000+3*(ti+1)) : 0 in
  nextk==20 ? (
    let ck=ib_builtin(src,tp,tl) in
    ck==5 ? (
      ti+3>=ib_g(s,12)||ib_g(s,368000+3*(ti+2))!=1||ib_g(s,368000+3*(ti+3))!=22 ? ib_fail(s) :
      ib_parse_iter(ints_set(ints_set(s,22,ib_g(s,368001+3*(ti+2))),23,ib_g(s,368002+3*(ti+2))),src,ti)
    ) :
    ck>=2 ? ints_set(ints_set(ib_opush(s,4,ck,0,0),11,ti+2),13,0) :
    let cfi=ib_find_fn_go(s,src) in
    cfi<0 ? ib_fail(s) : ints_set(ints_set(ib_opush(ib_queue_fn(s,cfi),4,1,cfi,0),11,ti+2),13,0)
  ) :
  let er=ib_find_env_go(s,src) in
  er>0 ? ints_set(ints_set(ib_vpush(s,er),11,ti+1),13,1) :
  let osp=ib_g(s,15),at=335000+4*(osp-1) in
  osp>0&&ib_g(s,at)==4&&ib_g(s,at+1)==15&&ib_g(s,at+3)==0&&ib_is_text(src,tp,tl) ?
    ints_set(ints_set(ib_row_alloc(s,41,5,0,0,0),11,ti+1),13,1) :
  let pi=ib_find_param_go(s,src),fb=342000+48*ib_g(s,10),pr=pi>=0 ? ib_g(s,30+pi) : 0 in
  pi<0 ? ib_fail(s) :
  pr>0 ? ints_set(ints_set(ib_vpush(s,pr),11,ti+1),13,1) :
  ints_set(ints_set(ints_set(ib_row_alloc(s,1,pi,0,0,ib_g(s,ib_pt_at(ib_g(s,10),pi))),30+pi,ib_g(s,17)+1),11,ti+1),13,1);

fn ib_parse_ident(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  ib_parse_ident_go(ints_set(ints_set(s,22,tp),23,tl),src,ti,tp,tl);

fn ib_copy_lit(s:ints,k:int,src:ints,sp:int,dp:int) -> ints =
  ints_set(s,dp+k,ints_get(src,sp+k,0));

fn ib_emit_text(s:ints,src:ints,tp:int,tl:int) -> ints =
  let raw_len=tl>=2 ? tl-2 : 0, lcur=ib_g(s,479999) in
  lcur<0||lcur+raw_len>32768 ? ib_fail(s) :
  ib_row_alloc(ints_set(iterate(ib_copy_lit,raw_len,s,src,tp+1,480000+lcur),479999,lcur+raw_len),40,lcur,raw_len,0,0);

fn ib_parse_prefix(s:ints,src:ints,ti:int) -> ints =
  let tk=ib_g(s,368000+3*ti),tp=ib_g(s,368001+3*ti),tl=ib_g(s,368002+3*ti) in
  tk==2 ? ints_set(ints_set(ib_emit_int(s,src,tp,tl),11,ti+1),13,1) :
  tk==3 ? ints_set(ints_set(ib_emit_text(s,src,tp,tl),11,ti+1),13,1) :
  tk==13 ? ints_set(ints_set(ib_row_alloc(s,18,0,0,0,0),11,ti+1),13,1) :
  tk==14 ? ints_set(ints_set(ib_row_alloc(s,17,0,0,0,0),11,ti+1),13,1) :
  tk==1 ? ib_parse_ident(s,src,ti,tp,tl) :
  tk==37||tk==39 ? ints_set(ints_set(ib_opush(s,2,tk,70,0),11,ti+1),13,0) :
  tk==20 ? ints_set(ints_set(ib_opush(s,3,0,0,0),11,ti+1),13,0) :
  tk==17 ? (
    let osp=ib_g(s,15),at=335000+4*(osp-1),base=ib_g(s,27)+2 in
    ti+1<ib_g(s,12)&&ib_g(s,368000+3*(ti+1))==20&&osp>0&&ib_g(s,at)==4&&ib_g(s,at+1)==3&&ib_g(s,at+3)==0&&base+4<332000 ?
      ints_set(ints_set(ib_opush(ints_set(ints_set(ints_set(ints_set(s,at,9),at+1,base),at+2,0),at+3,0),10,base,0,0),11,ti+2),13,0) :
    ti+1<ib_g(s,12)&&ib_g(s,368000+3*(ti+1))==20 ?
      ints_set(ints_set(ib_opush(s,4,21,0,0),11,ti+2),13,0) : ib_fail(s)
  ) :
  tk==21 ? (
    let osp=ib_g(s,15),at=335000+4*(osp-1),tag=osp>0 ? ib_g(s,at) : 0,a1=osp>0 ? ib_g(s,at+1) : 0,a2=osp>0 ? ib_g(s,at+2) : 0,a3=osp>0 ? ib_g(s,at+3) : 0 in
    tag==10&&a2==0&&a3==0 ?
      ints_set(ints_set((osp>=2&&ib_g(s,335000+4*(osp-2))==9 ? ib_vpush(ints_set(ints_set(ints_set(s,a1-2,0),a1-1,0),15,osp-1),0) : ib_row_alloc(ints_set(ints_set(ints_set(s,a1-2,0),a1-1,0),15,osp-1),42,0,0,0,0)),11,ti+1),13,1) :
    tag==4&&a1==21&&a3==0 ?
      ints_set(ints_set(ib_row_alloc(ints_set(s,15,osp-1),42,0,0,0,0),11,ti+1),13,1) :
    tag==4&&a1==1&&a3==0&&ib_g(s,342000+48*a2+2)==0 ?
      ints_set(ints_set(ib_emit_call(ib_row_alloc(ints_set(s,15,osp-1),2,0,0,0,0),1,a2,1),11,ti+1),13,1) : ib_fail(s)
  ) :
  tk==11 ? (
    ti+2>=ib_g(s,12)||ib_g(s,368000+3*(ti+1))!=1||ib_g(s,368000+3*(ti+2))!=26 ? ib_fail(s) :
    ints_set(ints_set(ib_opush(s,7,ib_g(s,16),ib_g(s,368001+3*(ti+1)),ib_g(s,368002+3*(ti+1))),11,ti+3),13,0)
  ) : ib_fail(s);

fn ib_env_push(s:ints,p:int,l:int,r:int) -> ints =
  let esp=ib_g(s,16),at=340000+3*esp in
  esp>=256 ? ib_fail(s) : ints_set(ints_set(ints_set(ints_set(s,at,p),at+1,l),at+2,r),16,esp+1);

fn ib_let_next(s:ints,at:int,ti:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s,at+2,ib_g(s,368001+3*(ti+1))),at+3,ib_g(s,368002+3*(ti+1))),11,ti+3),13,0);

fn ib_parse_delim_go(s:ints,ti:int,tk:int) -> ints =
  let osp=ib_g(s,15),vsp=ib_g(s,14),at=335000+4*(osp-1),
      tag=osp>0 ? ib_g(s,at) : 0,a1=osp>0 ? ib_g(s,at+1) : 0,a2=osp>0 ? ib_g(s,at+2) : 0,a3=osp>0 ? ib_g(s,at+3) : 0 in
  ib_g(s,0)!=1 ? s :
  tk==23 ? (
    tag!=5||vsp<1 ? ib_fail(s) :
    ints_set(ints_set(ints_set(ints_set(ints_set(s,at,6),at+2,ib_g(s,333000+vsp-1)),14,vsp-1),11,ti+1),13,0)
  ) :
  tk==22 ? (
    tag==4 ? ints_set(ints_set(ints_set(s,at+3,a3+1),11,ti+1),13,0) :
    tag==9 ? ints_set(ints_set(ints_set(s,at+3,a3+1),11,ti+1),13,0) :
    tag==10&&vsp>=1 ? ib_ints_save(s,at,a1,a2,a3,ib_g(s,333000+vsp-1),0,ti) :
    tag==7&&vsp>=1&&ti+2<ib_g(s,12)&&ib_g(s,368000+3*(ti+1))==1&&ib_g(s,368000+3*(ti+2))==26 ?
      ib_let_next(ib_env_push(ints_set(s,14,vsp-1),a2,a3,ib_g(s,333000+vsp-1)),at,ti) : ib_fail(s)
  ) :
  tk==12 ? (
    tag!=7||vsp<1 ? ib_fail(s) :
    ints_set(ints_set(ints_set(ib_env_push(ints_set(s,14,vsp-1),a2,a3,ib_g(s,333000+vsp-1)),at,8),11,ti+1),13,0)
  ) :
  tk==21 ? (
    tag==3 ? ints_set(ints_set(ints_set(s,15,osp-1),11,ti+1),13,1) :
    tag==4 ? ints_set(ints_set(ib_emit_call(ints_set(s,15,osp-1),a1,a2,a3+1),11,ti+1),13,1) :
    tag==10&&vsp>=1 ? ib_ints_save(s,at,a1,a2,a3,ib_g(s,333000+vsp-1),1,ti) :
    tag==9&&a3==2 ? ints_set(ints_set(ib_ints_finish_get(ints_set(s,15,osp-1),a1,ib_g(s,a1-2),ib_g(s,a1-1)),11,ti+1),13,1) :
    ib_fail(s)
  ) :
  tk==24 ? (osp!=0||vsp!=1 ? ib_fail(s) : ints_set(s,11,ti+1)) : ib_fail(s);

fn ib_parse_qmark(s:ints,ti:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<1 ? ib_fail(s) :
  ints_set(ints_set(ib_opush(ints_set(s,14,vsp-1),5,ib_g(s,333000+vsp-1),0,0),11,ti+1),13,0);

fn ib_parse_infix(s:ints,ti:int) -> ints =
  let tk=ib_g(s,368000+3*ti),pr=ib_prec(tk) in
  pr>0 ? ints_set(ints_set(ib_opush(ib_reduce(s,pr),1,tk,pr,0),11,ti+1),13,0) :
  tk==27 ? ib_parse_qmark(ib_reduce(s,10),ti) :
  ib_parse_delim_go(ib_reduce(s,0),ti,tk);

fn ib_parse_step(s:ints,k:int,src:ints) -> ints =
  let ti=ib_g(s,11),ed=ib_g(s,12) in
  ib_g(s,0)!=1||ti>ed ? s :
  ib_g(s,13)==0 ? ib_parse_prefix(s,src,ti) : ib_parse_infix(s,ti);

// Compile one queued function into 61423 format
fn ib_write_ptypes(s:ints,k:int,hdr:int,fb:int) -> ints =
  let t=ib_g(s,ib_pt_at(ib_g(s,10),k)),off=k<6 ? k : k<12 ? k-6 : k<18 ? k-12 : k-18,
      mul=k<6 ? 1 : k<12 ? 8 : k<18 ? 64 : 512,
      v=k<6 ? t : ib_g(s,hdr+9+off)+mul*t in
  ints_set(ints_set(s,30+k,0),hdr+9+off,v);

fn ib_compile_fn_done(s:ints,hdr:int) -> ints =
  ib_g(s,0)!=1||ib_g(s,17)<1||ib_g(s,14)!=1 ? ib_fail(s) :
  ints_set(ints_set(s,hdr+5,ib_g(s,17)),hdr+6,ib_g(s,333000));

fn ib_compile_fn(s:ints,q:int,src:ints) -> ints =
  ib_g(s,0)!=1||q>=ib_g(s,6) ? s :
  let fi=ib_g(s,367000+q),fb=342000+48*fi,hdr=ib_g(s,8),ar=ib_g(s,fb+2),
      b0=ib_g(s,fb+4),b1=ib_g(s,fb+5),ear=ar==0 ? 1 : ar in
  hdr+15>315000||ar<0||ar>20||b0<=0||b1<b0 ? ib_fail(s) :
  let s0=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      hdr,ib_g(s,fb+7)),hdr+1,0),hdr+2,0),hdr+3,2),hdr+4,hdr-2048+15),hdr+7,ear),hdr+8,ib_g(s,fb+3)),
      s1=ar==0 ? ints_set(ints_set(s0,10,fi),hdr+9,1) : iterate(ib_write_ptypes,ar,ints_set(s0,10,fi),hdr,fb) in
  ib_compile_fn_done(
    iterate(ib_parse_step,b1-b0+1,
      ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
        s1,8,hdr+15),10,fi),11,b0),12,b1),13,0),14,0),15,0),16,0),17,0),27,329000),
      src),
    hdr);

fn ib_copy_pool_out(s:ints,k:int,oc:int) -> ints =
  ints_set(s,oc+k,ib_g(s,480000+k));

fn ib_finish(s:ints,n:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let qc=ib_g(s,6),tr=ib_g(s,9),oc=ib_g(s,8),ln=oc-2048,
      pl=ib_g(s,479999),tot=ln+pl,
      tfi=ib_g(s,21),esym=ib_g(s,342000+48*tfi+7) in
  qc<1||tr<1||tr>28200||pl<0||pl>32768||8+15*qc+11*tr!=ln||oc+pl>340000 ? ib_fail(s) :
  let s1=iterate(ib_copy_pool_out,pl,s,oc) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s1,
    2048,61423),2049,1),2050,qc),2051,tr),2052,esym),2053,tot),2054,ib_g(s,5)+2),2055,pl),1,tot);

fn ib_build_after_scan(s:ints,src:ints,n:int,ordinal:int) -> ints =
  let fc=ib_g(s,5),tfi=ordinal<0 ? fc-1 : ordinal in
  ib_g(s,0)!=1||ib_g(s,20)!=0||fc<1||tfi<0||tfi>=fc ? ib_fail(s) :
  ib_finish(iterate(ib_compile_fn,512,ib_queue_fn(ints_set(ints_set(ints_set(ints_set(s,6,0),8,2056),9,0),21,tfi),tfi),src),n);

fn ib_after_lex(s:ints,src:ints,n:int,ordinal:int) -> ints =
  ib_build_after_scan(iterate(ib_scan_tok,ib_g(s,2),s,src),src,n,ordinal);

fn gs_source_inventory_build(s:ints,src:ints,n:int,ordinal:int) -> ints =
  ints_len(s)!=1048576||n<1||n>ints_len(src)||n>262144 ? ints_set(s,0,0) :
  ib_after_lex(ib_lex_end(iterate(ib_lex_byte,n,ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),2,0),4,0),5,0),20,0),479999,0),src),src,n),src,n,ordinal);
