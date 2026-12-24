// Native GS source-to-inventory compiler (raw ASCII bytes -> 61423 inventory).
// Self-contained Stage 1 frontend enabling full 5-stage self-reproduction with zero Stage-0 seed.
fn ib_g(s:ints,i:int) -> int = ints_get(s,i,-1);
fn ib_fail(s:ints) -> ints = ints_set(s,0,0);
fn ib_alnum(c:int) -> bool = (c>=65&&c<=90)||(c>=97&&c<=122)||c==95||(c>=48&&c<=57);

fn ib_eq_step(ok:int,i:int,src:ints,a:int,b:int) -> int =
  ok==1&&ib_c(src,a+i)==ints_get(src,b+i,-2) ? 1 : 0;
fn ib_eq(src:ints,a:int,al:int,b:int,bl:int) -> bool =
  al==bl&&iterate(ib_eq_step,al,1,src,a,b)==1;

fn ib_p2(src:ints,p:int) -> int = ib_c(src,p)+128*ib_c(src,p+1);
fn ib_p3(src:ints,p:int) -> int = ib_p2(src,p)+16384*ib_c(src,p+2);
fn ib_kw_go(src:ints,p:int,l:int,a:int,a2:int) -> int =
  l==2 ? (a2==14182 ? 10 : a2==14185 ? 12 : 1) :
  l==3 ? (a==1913580 ? 11 : a==1914729 ? 15 : 1) :
  l==4 ? (let c=ib_c(src,p+3) in a==1931636&&c==101 ? 13 : a==1832930&&c==108 ? 16 : a==1914729&&c==115 ? 17 : 1) :
  l==5&&a==1781990&&ib_p2(src,p+3)==13043 ? 14 :
  l==8&&a==1864434&&ib_p3(src,p+3)==1881333&&ib_p2(src,p+6)==14821 ? 18 :
  l==7&&a==1898341&&ib_p3(src,p+3)==1669493&&ib_c(src,p+6)==115 ? 19 : 1;

fn ib_kw(src:ints,p:int,l:int) -> int =
  ib_kw_go(src,p,l,ib_p3(src,p),ib_p2(src,p));
fn ib_is_text(src:ints,p:int,l:int) -> bool =
  l==4&&ib_p3(src,p)==1979124&&ib_c(src,p+3)==116;
fn ib_is_seq(src:ints,p:int,l:int) -> bool =
  l==3&&ib_p3(src,p)==1864435;

fn ib_builtin(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  l==8&&a==1914729&&ib_p2(src,p+3)==12275 ?
    (let t=ib_p3(src,p+5) in t==1815276 ? 2 : t==1913575 ? 3 : t==1913587 ? 4 : 1) :
  l==11&&a==1914729&&ib_p2(src,p+3)==12275&&ib_p3(src,p+5)==1816547&&ib_p3(src,p+8)==1913059 ? 29 :
  l==7&&a==1669737&&ib_p3(src,p+3)==1913074&&ib_c(src,p+6)==101 ? 5 :
  l==4&&a==1783782&&ib_c(src,p+3)==100 ? 30 :
  a==825845&&ib_c(src,p+3)==95 ?
    (let t=ib_p3(src,p+4) in l==7&&t==1652577 ? 6 : l==6&&ib_p2(src,p+4)==14703 ? 7 : l==7&&t==1782899 ? 8 : l==7&&t==1881203 ? 9 : l==7&&t==1882104 ? 18 : l==7&&t==1914862 ? 19 : l==7&&t==1651297 ? 20 : l==7&&t==1620723 ? 22 : l==7&&t==1784557 ? 24 : l==8&&t==1914866&&ib_c(src,p+7)==114 ? 25 : l==8&&t==1914866&&ib_c(src,p+7)==108 ? 26 : l==13&&t==1914866&&ib_c(src,p+7)==108&&ib_c(src,p+8)==95&&ib_p3(src,p+9)==1732848&&ib_c(src,p+12)==114 ? 27 : l==10&&t==1784557&&ib_p3(src,p+7)==1733727 ? 28 : 1) :
  a==1979124&&ib_p2(src,p+3)==12276 ?
    (let t=ib_p3(src,p+5) in
      l==8&&t==1815276 ? 10 :
      l==7&&ib_p2(src,p+5)==14945 ? 11 :
      l==8&&t==1913575 ? 12 :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 13 :
      l==10&&t==1734259&&ib_p2(src,p+8)==13027 ? 14 : 1) :
  l==3&&a==825845 ? 23 :
  l==3&&a==1864435 ? 15 :
  a==1864435&&ib_c(src,p+3)==95 ?
    (let t=ib_p3(src,p+4) in l==7&&t==1815276 ? 16 : l==7&&t==1913575 ? 17 : 1) : 1;
fn ib_tok(s:ints,k:int,p:int,l:int) -> ints =
  let tc=ib_g(s,2),at=520000+3*tc in
  ib_g(s,0)!=1||tc>=176000 ? ib_fail(s) :
  ints_set(ib_s3(s,at,k,p,l),2,tc+1);

fn ib_tok0(s:ints,k:int,p:int,l:int) -> ints = ib_tok(ints_set(s,4,0),k,p,l);
fn ib_adv(s:ints,t:int,m:int) -> ints = ib_set2(s,11,t,13,m);
fn ib_tk(s:ints,t:int,f:int) -> int = ib_g(s,520000+f+3*t);
fn ib_vt(s:ints,v:int) -> int = ib_g(s,368000+v-1);
fn ib_c(src:ints,p:int) -> int = ints_get(src,p,-1);
fn ib_vpop(s:ints,v:int) -> ints = ints_set(s,14,v-1);
fn ib_vp(s:ints,v:int,k:int) -> ints = ints_set(s,14,v-k);
fn ib_opop(s:ints,o:int) -> ints = ints_set(s,15,o-1);
fn ib_st(s:ints,v:int) -> ints = ints_set(s,20,v);
fn ib_set2(s:ints,a:int,b:int,c:int,d:int) -> ints = ints_set(ints_set(s,a,b),c,d);
fn ib_ls(s:ints,k:int,v:int) -> ints = ib_set2(s,4,k,19,v);
fn ib_lex_start(s:ints,i:int,c:int) -> ints =
  c==32||c==9||c==10||c==13 ? ints_set(s,4,0) :
  (c>=65&&c<=90)||(c>=97&&c<=122)||c==95 ? ib_ls(s,1,i) :
  c>=48&&c<=57 ? ib_ls(s,2,i) :
  c==47 ? ints_set(s,4,4) :
  c==34 ? ib_ls(s,6,i) :
  c==45||c==61||c==33||c==60||c==62||c==124||c==38 ? ib_ls(s,5,c) :
  let op=c==40 ? 20 : c==41 ? 21 : c==44 ? 22 : c==58 ? 23 : c==59 ? 24 : c==63 ? 27 : c==43 ? 36 : c==42 ? 38 : 0 in
  op>0 ? ib_tok0(s,op,i,1) : ib_fail(s);
fn ib_lex_flush_op(s:ints,i:int,c:int,prev:int) -> ints =
  let k2=prev==45&&c==62?25:prev==61&&c==61?30:prev==33&&c==61?31:prev==60&&c==61?33:prev==62&&c==61?35:prev==124&&c==124?28:prev==38&&c==38?29:0 in
  k2>0 ? ib_tok0(s,k2,i-1,2) :
  let k=prev==45 ? 37 : prev==61 ? 26 : prev==33 ? 39 : prev==60 ? 32 : prev==62 ? 34 : 0 in
  k==0 ? ib_fail(s) : ib_lex_start(ib_tok0(s,k,i-1,1),i,c);
fn ib_lex_end12(s:ints,src:ints,i:int,c:int,p:int,st:int) -> ints =
  (st==1 ? ib_alnum(c) : c>=48&&c<=57) ? s :
  ib_lex_start(ib_tok0(s,st==1 ? ib_kw(src,p,i-p) : 2,p,i-p),i,c);
fn ib_lex_byte_go(s:ints,src:ints,i:int,st:int,c:int,p:int) -> ints =
  st==3 ? (c==10 ? ints_set(s,4,0) : s) :
  st==4 ? (c==47 ? ints_set(s,4,3) : ib_fail(s)) :
  st==6 ? (c==92 ? ints_set(s,4,7) : c==34 ? ib_tok0(s,3,p,i-p+1) : s) :
  st==7 ? ints_set(s,4,6) :
  st==1||st==2 ? ib_lex_end12(s,src,i,c,p,st) :
  st==5 ? ib_lex_flush_op(s,i,c,p) :
  ib_lex_start(s,i,c);

fn ib_lex_byte(s:ints,i:int,src:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  ib_lex_byte_go(s,src,i,ib_g(s,4),ints_get(src,i,0),ib_g(s,19));
fn ib_lex_end_go(s:ints,src:ints,n:int,st:int,p:int) -> ints =
  st==0||st==3 ? s :
  st==1 ? ib_tok0(s,ib_kw(src,p,n-p),p,n-p) :
  st==2 ? ib_tok0(s,2,p,n-p) :
  st==5 ? ib_lex_flush_op(s,n,32,p) : ib_fail(s);

fn ib_lex_end(s:ints,src:ints,n:int) -> ints =
  ib_g(s,0)!=1 ? s : ib_lex_end_go(s,src,n,ib_g(s,4),ib_g(s,19));
fn ib_type_code(tk:int) -> int = tk==15 ? 1 : tk==16 ? 2 : tk==17 ? 4 : 0;
fn ib_type_code_src(src:ints,tk:int,tp:int,tl:int) -> int =
  tk==1&&ib_is_text(src,tp,tl) ? 5 : tk==1&&ib_is_seq(src,tp,tl) ? 6 : ib_type_code(tk);

fn ib_pt_at(fi:int,k:int) -> int = k<12 ? 342000+48*fi+8+k : 315000+6*fi+(k-12);
fn ib_pp_at(fi:int,k:int) -> int = k<12 ? 342000+48*fi+20+k : 318072+6*fi+(k-12);
fn ib_pl_at(fi:int,k:int) -> int = k<12 ? 342000+48*fi+32+k : 321144+6*fi+(k-12);
fn ib_scan_st9_go(s:ints,tk:int,ti:int,fb:int,fc:int,pd:int,ld:int) -> ints =
  tk==20||tk==21 ? ints_set(s,21,tk==20 ? pd+1 : pd>0 ? pd-1 : 0) :
  pd!=0 ? s :
  tk==11||tk==12 ? ints_set(s,28,tk==11 ? ld+1 : ld>0 ? ld-1 : 0) :
  tk==19 ? ints_set(s,26,1) :
  tk==30&&ib_g(s,26)==1&&ib_g(s,fb+4)==0 ? ints_set(s,fb+4,ti+1) :
  tk==26&&ld==0 ? ib_st(ints_set(s,fb+4,ti+1),10) :
  tk==24 ? ib_st(ib_set2(s,fb+5,ib_g(s,fb+4)>0 ? ti : 0,5,fc+1),0) : s;

fn ib_scan_st9(s:ints,tk:int,ti:int,fb:int,fc:int) -> ints =
  ib_scan_st9_go(s,tk,ti,fb,fc,ib_g(s,21),ib_g(s,28));
fn ib_st58(s:ints,src:ints,fc:int,ar:int,tk:int,tp:int,tl:int,fb:int,st:int) -> ints =
  let tc=ib_type_code_src(src,tk,tp,tl) in
  st==5 ? ib_st(ar<18 ? ib_set2(s,ib_pt_at(fc,ar),tc,fb+2,ar+1) : ints_set(s,fb+2,ar+1),tc==6 ? 11 : 7) :
  ib_st(ints_set(ib_set2(ib_s2(s,fb+3,tc,0),21,0,26,0),28,0),tc==6 ? 12 : 9);
fn ib_scan_hi(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int,ar:int) -> ints =
  st==5||st==8 ? ib_st58(s,src,fc,ar,tk,tp,tl,fb,st) :
  st==11||st==12 ? (tk==21 ? ib_st(s,st==11?7:9) : s) :
  st==7 ? (tk==22||tk==21 ? ib_st(s,tk==22?3:6) : ib_fail(s)) :
  st==9 ? ib_scan_st9(s,tk,ti,fb,fc) :
  st==10 ? (tk==24 ? ib_st(ib_set2(s,fb+5,ti,5,fc+1),0) : s) :
  ib_fail(s);
fn ib_scan_lo(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int,ar:int) -> ints =
  st==2||st==4||st==6 ? (tk==(st==2?20:st==4?23:25) ? ib_st(s,st==2?3:st==4?5:8) : ib_fail(s)) :
  st==3 ? (tk==21 ? ib_st(s,6) : tk==1 ? ib_st(ar<18 ? ib_set2(s,ib_pp_at(fc,ar),tp,ib_pl_at(fc,ar),tl) : s,4) : ib_fail(s)) :
  ib_scan_hi(s,src,ti,st,tk,tp,tl,fc,fb,ar);

fn ib_scan_tok_go(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int) -> ints =
  st==0 ? (tk==10&&fc<512 ? ib_st(ib_set2(s,fb+2,0,fb+6,0),1) : ib_fail(s)) :
  st==1 ? (tk==1 ? ib_st(ints_set(ib_s2(s,fb,tp,tl),fb+7,fc+2),2) : ib_fail(s)) :
  ib_scan_lo(s,src,ti,st,tk,tp,tl,fc,fb,ib_g(s,fb+2));

fn ib_scan_tok(s:ints,ti:int,src:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  let fc=ib_g(s,5) in
  ib_scan_tok_go(s,src,ti,ib_g(s,20),ib_tk(s,ti,0),ib_tk(s,ti,1),ib_tk(s,ti,2),fc,342000+48*fc);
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

fn ib_queue_fn_go(s:ints,fi:int,fb:int,qc:int) -> ints =
  fi<0||fi>=ib_g(s,5) ? ib_fail(s) :
  ib_g(s,fb+6)==1 ? s :
  qc>=512 ? ib_fail(s) :
  ints_set(ib_set2(s,fb+6,1,367000+qc,fi),6,qc+1);

fn ib_queue_fn(s:ints,fi:int) -> ints =
  ib_queue_fn_go(s,fi,342000+48*fi,ib_g(s,6));
fn ib_vpush(s:ints,r:int) -> ints =
  let sp=ib_g(s,14) in
  sp>=8192 ? ib_fail(s) : ib_set2(s,368000+sp,r,14,sp+1);

fn ib_opush(s:ints,tag:int,a1:int,a2:int,a3:int) -> ints =
  let sp=ib_g(s,15),at=335000+4*sp in
  sp>=1024 ? ib_fail(s) :
  ints_set(ib_s4(s,at,tag,a1,a2,a3),15,sp+1);

fn ib_zero_at(s:ints,k:int,base:int) -> ints = ints_set(s,base+k,0);
fn ib_s2(s:ints,o:int,a:int,b:int) -> ints = ints_set(ints_set(s,o,a),o+1,b);
fn ib_s3(s:ints,o:int,a:int,b:int,c:int) -> ints = ints_set(ib_s2(s,o,a,b),o+2,c);
fn ib_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ib_s2(ib_s2(s,o,a,b),o+2,c,d);
fn ib_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints = ints_set(ib_s4(s,o,a,b,c,d),o+4,e);

fn ib_row_alloc(s:ints,t:int,w1:int,w2:int,w3:int,w4:int) -> ints =
  let nr=ib_g(s,17),oc=ib_g(s,8) in
  ib_g(s,0)!=1||nr>=4096||oc+11>315000 ? ib_fail(s) :
  ib_vpush(ints_set(ib_set2(
    iterate(ib_zero_at,6,ib_s5(s,oc,t,w1,w2,w3,w4),oc+5),
    17,nr+1,9,ib_g(s,9)+1),8,oc+11),nr+1);
fn ib_ra0(s:ints,t:int) -> ints = ib_row_alloc(s,t,0,0,0,0);
fn ib_ra2(s:ints,t:int,w1:int,w2:int) -> ints = ib_row_alloc(s,t,w1,w2,0,0);
fn ib_rap(s:ints,v:int,t:int,w1:int,w2:int) -> ints = ib_ra2(ib_vp(s,v,2),t,w1,w2);
fn ib_rap3(s:ints,v:int,t:int,w1:int,w2:int) -> ints = ib_ra2(ib_vp(s,v,3),t,w1,w2);
fn ib_rap3w(s:ints,v:int,t:int,w1:int,w2:int,w3:int) -> ints = ib_row_alloc(ib_vp(s,v,3),t,w1,w2,w3,0);
fn ib_rap1(s:ints,v:int,t:int,w1:int,w2:int) -> ints = ib_ra2(ib_vp(s,v,1),t,w1,w2);
fn ib_rav1(s:ints,v:int,vb:int,t:int) -> ints = ib_row_alloc(ib_vp(s,v,1),t,ib_g(s,vb),0,0,0);
fn ib_rav2(s:ints,v:int,vb:int,t:int) -> ints = ib_ra2(ib_vp(s,v,2),t,ib_g(s,vb),ib_g(s,vb+1));
fn ib_rav3(s:ints,v:int,vb:int,t:int) -> ints = ib_row_alloc(ib_vp(s,v,3),t,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0);

// Decimal literal -> 8 little-endian bytes at row+3..row+10 (no / or %)
fn ib_q256(v:int) -> int =
  let q3=v>=2048 ? 8 : 0,r3=v-256*q3,
      q2=r3>=1024 ? 4 : 0,r2=r3-256*q2,
      q1=r2>=512 ? 2 : 0,r1=r2-256*q1,
      q0=r1>=256 ? 1 : 0 in q3+q2+q1+q0;

fn ib_dec_carry(s:ints,k:int,base:int) -> ints =
  let v=10*ib_g(s,base+k)+ib_g(s,24),q=ib_q256(v) in
  ib_set2(s,base+k,v-256*q,24,q);

fn ib_dec_digit(s:ints,i:int,src:ints,start:int) -> ints =
  let d=ints_get(src,start+i,48)-48,base=ib_g(s,25) in
  iterate(ib_dec_carry,8,ints_set(s,24,d),base);

fn ib_emit_int_go(s:ints,src:ints,p:int,l:int,oc:int) -> ints =
  ib_g(s,0)!=1 ? s : iterate(ib_dec_digit,l,ints_set(s,25,oc+3),src,p);

fn ib_emit_int(s:ints,src:ints,p:int,l:int) -> ints =
  let oc=ib_g(s,8) in
  ib_emit_int_go(ib_ra0(s,2),src,p,l,oc);

// Operator precedence & reduction
fn ib_prec(tk:int) -> int =
  tk==28 ? 10 : tk==29 ? 20 : tk==30||tk==31 ? 30 :
  tk>=32&&tk<=35 ? 40 : tk==36||tk==37 ? 50 : tk==38 ? 60 : 0;

fn ib_bin_tag(tk:int) -> int =
  tk==36 ? 3 : tk==37 ? 4 : tk==38 ? 5 :
  tk==32 ? 7 : tk==33 ? 8 : tk==34 ? 9 : tk==35 ? 10 :
  tk==30 ? 11 : tk==31 ? 12 : tk==29 ? 13 : tk==28 ? 14 : 0;

fn ib_reduce_go(s:ints,min_prec:int,osp:int,vsp:int,tag:int,a1:int,a2:int) -> ints =
  let want=tag==1&&a2>=min_prec ? 2 : tag==2||(tag==6&&min_prec==0) ? 1 : 0 in
  want>0&&vsp<want ? ib_fail(s) :
  tag==1&&a2>=min_prec ? ib_rap(ib_opop(s,osp),vsp,ib_bin_tag(a1),ib_g(s,368000+vsp-2),ib_vt(s,vsp)) :
  tag==2 ? ib_ra2(ib_vpop(ib_opop(s,osp),vsp),a1==37 ? 6 : 15,ib_vt(s,vsp),0) :
  tag==6&&min_prec==0 ? ib_row_alloc(ib_vpop(ib_opop(s,osp),vsp),16,a1,a2,ib_vt(s,vsp),0) :
  tag==8&&min_prec==0 ? ints_set(ib_opop(s,osp),16,a1) : s;
fn ib_reduce_one(s:ints,min_prec:int) -> ints =
  let osp=ib_g(s,15),at=335000+4*(osp-1) in
  ib_g(s,0)!=1||osp<=0 ? s :
  ib_reduce_go(s,min_prec,osp,ib_g(s,14),ib_g(s,at),ib_g(s,at+1),ib_g(s,at+2));

fn ib_reduce_step(s:ints,k:int,min_prec:int) -> ints = ib_reduce_one(s,min_prec);
fn ib_reduce(s:ints,min_prec:int) -> ints = iterate(ib_reduce_step,64,s,min_prec);

// Call emission on ')'
fn ib_copy_arg(s:ints,k:int,base:int,vbase:int) -> ints =
  ints_set(s,base+k,ib_g(s,vbase+k));

fn ib_emit_call_ext(s:ints,argc:int,oc:int,vb:int) -> ints =
  let nr=ib_g(s,17),oc2=oc+11 in
  ib_g(s,0)!=1||argc<=8 ? s :
  nr>=4096||oc2+11>315000 ? ib_fail(s) :
  iterate(ib_copy_arg,argc-8,
    ints_set(ib_set2(iterate(ib_zero_at,11,s,oc2),17,nr+1,9,ib_g(s,9)+1),8,oc2+11),
    oc2+1,vb+8);

fn ib_emit_call_go(s:ints,argc:int,oc:int,vb:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let c1=argc<=8 ? argc-1 : 7 in
  ib_emit_call_ext(iterate(ib_copy_arg,c1,s,oc+4,vb+1),argc,oc,vb);

fn ib_f255(s:ints,k:int,b:int) -> ints = ints_set(s,b+k,255);
fn ib_neg1_go(s:ints,oc:int) -> ints = iterate(ib_f255,8,s,oc+3);
fn ib_neg1(s:ints) -> ints = let oc=ib_g(s,8) in ib_neg1_go(ib_ra0(s,2),oc);
fn ib_u32m_go(s:ints,oc:int) -> ints = iterate(ib_f255,4,s,oc+3);
fn ib_u32m(s:ints) -> ints = let oc=ib_g(s,8) in ib_u32m_go(ib_ra0(s,2),oc);

fn ib_rap2(s:ints,vsp:int,o1:int,a1:int,b1:int,o2:int,a2:int,b2:int) -> ints =
  ib_rap(ib_rap(s,vsp,o1,a1,b1),vsp,o2,a2,b2);
fn ib_r3p(s:ints,vsp:int,o1:int,a1:int,b1:int,o2:int,a2:int,b2:int) -> ints =
  ib_rap3(ib_rap3(s,vsp,o1,a1,b1),vsp,o2,a2,b2);
fn ib_u12v(s:ints,vsp:int,k:int,v:int) -> ints = ib_emit_u12(ints_set(s,14,vsp-k),v);
fn ib_emit_ck(s:ints,a0:int,a1:int,r0:int,vsp:int,o1:int,o2:int) -> ints =
  ib_rap2(ib_rap2(ib_rap2(ib_u12v(ib_rap(ib_u12v(ib_rap(ib_u32m(ib_vp(s,vsp,2)),vsp,36,a0,r0),vsp,2,31),vsp,36,a1,r0+2),vsp,2,32),vsp,4,r0+4,r0+3,36,r0+5,r0+2),vsp,o1,r0+1,r0+3,o2,r0+1,r0+6),vsp,37,r0+7,r0+8,36,r0+9,r0);
fn ib_emit_ck25(s:ints,a0:int,a1:int,r0:int,vsp:int) -> ints = ib_emit_ck(s,a0,a1,r0,vsp,27,38);
fn ib_emit_ck26(s:ints,a0:int,a1:int,r0:int,vsp:int) -> ints = ib_emit_ck(s,a0,a1,r0,vsp,38,27);

fn ib_emit_ck27(s:ints,a0:int,a1:int,a2:int,r0:int,vsp:int) -> ints =
  ib_rap3w(ib_r3p(ib_r3p(ib_r3p(ib_rap3w(ib_rap3w(ib_rap3(ib_u12v(ib_rap3(ib_u12v(ib_rap3(ib_u12v(ib_r3p(ib_u32m(ib_vp(s,vsp,3)),vsp,36,a0,r0,36,a1,r0),vsp,3,31),vsp,36,a2,r0+3),vsp,3,32),vsp,36,a2,r0+5),vsp,3,0),vsp,11,r0+6,r0+7),vsp,16,r0+8,r0+1,r0+2),vsp,16,r0+8,r0+2,r0+1),vsp,11,r0+4,r0+7,4,r0+5,r0+4),vsp,38,r0+9,r0+4,27,r0+10,r0+12),vsp,37,r0+13,r0+14,36,r0+15,r0),vsp,16,r0+11,r0+9,r0+16);

fn ib_emit_ck28(s:ints,a0:int,a1:int,r0:int,vsp:int) -> ints =
  ib_rap(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_u12v(ib_emit_u16m(ints_set(ib_u32m(ib_vp(s,vsp,2)),14,vsp-2)),vsp,2,16),vsp,36,a0,r0+1,36,a0,r0),vsp,27,r0+4,r0+2,36,a1,r0+1),vsp,36,a1,r0,27,r0+7,r0+2),vsp,5,r0+3,r0+6,5,r0+3,r0+8),vsp,5,r0+5,r0+6,5,r0+5,r0+8),vsp,27,r0+9,r0+2,36,r0+10,r0+1),vsp,36,r0+11,r0+1,3,r0+13,r0+14),vsp,3,r0+16,r0+15,27,r0+17,r0+2),vsp,27,r0+10,r0+2,27,r0+11,r0+2),vsp,3,r0+12,r0+19,3,r0+21,r0+20),vsp,3,r0+22,r0+18);

fn ib_set_if(s:ints,cond:bool,idx:int,val:int) -> ints =
  cond ? ints_set(s,idx,val) : s;
fn ib_ck21_s(s:ints,i:int,oc:int,vb:int) -> ints = ints_set(s,oc+5+i,ib_g(s,vb+3+i));
fn ib_emit_ck21(s:ints,vsp:int,vb:int,oc:int,argc:int) -> ints =
  let a1=argc>=1&&argc<=8?ib_g(s,vb):0,
      a2=argc>=2&&argc<=8?ib_g(s,vb+1):0,
      a3=argc>=3&&argc<=8?ib_g(s,vb+2):0,
      s0=ib_row_alloc(ints_set(s,14,vsp-argc),42,argc,a1,a2,a3) in
  argc>=4&&argc<=8 ? iterate(ib_ck21_s,argc-3,s0,oc,vb) : s0;
fn ib_ck19_end(z:ints,vsp:int,rm:int,is19:bool) -> ints = is19 ? ib_rap1(z,vsp,4,rm,rm+1) : z;
fn ib_emit_ck18_24(s:ints,ck:int,vsp:int,vb:int,argc:int) -> ints =
  ck==19||ck==23 ? (argc!=1 ? ib_fail(s) :
    let a0=ib_g(s,vb),rm=ib_g(s,17)+1 in
    ib_ck19_end(ib_rap1(ib_u32m(ib_vpop(s,vsp)),vsp,36,a0,rm),vsp,rm,ck==19)) :
  argc!=2 ? ib_fail(s) :
  let a0=ib_g(s,vb),a1=ib_g(s,vb+1),rs=ib_g(s,17)+1 in
  ck==18 ? ib_rap(ib_rap2(s,vsp,37,a0,a1,36,a0,a1),vsp,4,rs,rs+1) :
  ck==20||ck==22||ck==24 ? ib_rap(ib_u32m(ints_set(ib_rap(s,vsp,ck==20?3:ck==22?4:5,a0,a1),14,vsp-2)),vsp,36,rs,rs+1) :
  ib_fail(s);
fn ib_emit_ck_low(s:ints,ck:int,vsp:int,vb:int) -> ints =
  ck==2&&ib_g(s,0)!=1 ? s :
  ck==2||ck==10||ck==16 ? ib_rav1(s,vsp,vb,ck==2?25:ck==10?44:31) :
  ck==13||ck==29||(ck>=6&&ck<=9) ? ib_rav2(s,vsp,vb,ck==13?28:ck==29?43:ck==9?27:ck+30) :
  ck==14||ck==17||ck==3||ck==12||ck==4 ? ib_rav3(s,vsp,vb,ck==14?29:ck==17?32:ck==3?26:ck==12?45:23) :
  ib_fail(s);
fn ib_emit_ck2568(s:ints,ck:int,a0:int,a1:int,r0:int,vsp:int) -> ints =
  ck==25 ? ib_emit_ck25(s,a0,a1,r0,vsp) :
  ck==26 ? ib_emit_ck26(s,a0,a1,r0,vsp) :
  ib_emit_ck28(s,a0,a1,r0,vsp);
fn ib_emit_call_hi(s:ints,ck:int,callee:int,argc:int,vsp:int,vb:int,oc:int) -> ints =
  ck>=18&&ck<=24 ? ib_emit_ck18_24(s,ck,vsp,vb,argc) :
  ck==25||ck==26||ck==28 ? (argc!=2 ? ib_fail(s) : ib_emit_ck2568(s,ck,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,17)+1,vsp)) :
  ck==27 ? (argc!=3 ? ib_fail(s) : ib_emit_ck27(s,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,17)+1,vsp)) :
  let t=ck==5 ? 61 : ck==30 ? 46 : 19,sym=ib_g(s,342000+48*callee+7),a0=ib_g(s,vb) in
  ib_emit_call_go(ib_row_alloc(ib_vp(s,vsp,argc),t,sym,argc,a0,0),argc,oc,vb);
fn ib_emit_call_mid(s:ints,ck:int,callee:int,argc:int,vsp:int,vb:int,oc:int) -> ints =
  let need=ck==2||ck==10||ck==16 ? 1 : ck==13||ck==29||(ck>=6&&ck<=9) ? 2 : ck==3||ck==4||ck==12||ck==14||ck==17 ? 3 : 0 in
  need>0 ? (argc!=need ? ib_fail(s) : ib_emit_ck_low(s,ck,vsp,vb)) :
  ck==11 ? (argc!=2 ? ib_fail(s) :
    let a0=ib_g(s,vb),a1=ib_g(s,vb+1),neg1=ib_g(s,17)+1 in
    ib_row_alloc(ib_vp(ib_neg1(ib_vp(s,vsp,2)),vsp,2),45,a0,a1,neg1,0)) :
  ib_emit_call_hi(s,ck,callee,argc,vsp,vb,oc);
fn ib_emit_call(s:ints,ck:int,callee:int,argc:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<argc||argc<1 ? ib_fail(s) :
  ck==15 ? ib_ra2(ib_vp(s,vsp,argc),30,argc,0) :
  ck==21 ? ib_emit_ck21(s,vsp,368000+vsp-argc,ib_g(s,8),argc) :
  argc>18 ? ib_fail(s) :
  ib_emit_call_mid(s,ck,callee,argc,vsp,368000+vsp-argc,ib_g(s,8));

fn ib_emit_u16m(s:ints) -> ints =
  let oc=ib_g(s,8) in
  ib_s2(ib_ra0(s,2),oc+3,255,255);

fn ib_emit_u12(s:ints,v:int) -> ints =
  let q=ib_q256(v),r=v-256*q,oc=ib_g(s,8) in
  ib_s2(ib_ra0(s,2),oc+3,r,q);

fn ib_ints_is_zero(s:ints,r:int) -> bool =
  let o=ib_g(s,8)-11 in
  r==ib_g(s,17)&&ib_g(s,o)==2&&ib_g(s,o+3)==0&&ib_g(s,o+4)==0&&ib_g(s,o+5)==0&&
  ib_g(s,o+6)==0&&ib_g(s,o+7)==0&&ib_g(s,o+8)==0&&ib_g(s,o+9)==0&&ib_g(s,o+10)==0;

fn ib_ints_close(s:ints,base:int,nm:int,nnz:int,ti:int) -> ints =
  let osp=ib_g(s,15),vsp=ib_g(s,14) in
  vsp>=1024 ? ib_fail(s) :
  ib_adv(ib_vpush(ib_opop(ints_set(ib_s2(s,base-2,nm,nnz),27,base+2*nnz),osp),0),ti+1,1);

fn ib_isave_s1(s0:ints,z:bool,base:int,nz:int,m:int,r:int) -> ints = z ? s0 : ib_s2(s0,base+2*nz,m,r);
fn ib_ints_save_go(s:ints,at:int,base:int,m:int,nz:int,r:int,close:int,ti:int,z:bool,nnz:int,nm:int,vsp:int) -> ints =
 !z&&base+2*nz+2>=332000 ? ib_fail(s) :
 close==0 ? ib_adv(ib_s2(ib_isave_s1(ib_vpop(s,vsp),z,base,nz,m,r),at+2,nm,nnz),ti+1,0) :
 ib_ints_close(ib_isave_s1(ib_vpop(s,vsp),z,base,nz,m,r),base,nm,nnz,ti);

fn ib_ints_save(s:ints,at:int,base:int,m:int,nz:int,r:int,close:int,ti:int) -> ints =
 let z=ib_ints_is_zero(s,r) in
 ib_ints_save_go(s,at,base,m,nz,r,close,ti,z,z?nz:nz+1,m+1,ib_g(s,14));
fn ib_vpop1(s:ints) -> ints = ints_set(s,14,ib_g(s,14)-1);

fn ib_ints_emit_step(s:ints,j:int,base:int,idx:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let vsp=ib_g(s,14),acc=ib_vt(s,vsp),
      k=ib_g(s,base+2*j),rv=ib_g(s,base+2*j+1),rk=ib_g(s,17)+1 in
  ib_row_alloc(ib_vpop1(ib_row_alloc(ib_vpop1(ib_emit_u12(ib_vpop(s,vsp),k)),11,idx,rk,0,0)),16,rk+1,rv,acc,0);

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
  let vsp=ib_g(s,14),acc=ib_vt(s,vsp) in
  ib_ints_finish_bounds(ib_vpop(s,vsp),idx,def,m,acc);

fn ib_ints_finish_go(s:ints,base:int,idx:int,def:int,m:int,nz:int) -> ints =
  ib_ints_finish_go_after(iterate(ib_ints_emit_step,nz,ib_emit_u12(s,0),base,idx),idx,def,m);

fn ib_ints_finish_get(s:ints,base:int,m:int,nz:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<3 ? ib_fail(s) :
  let idx=ib_g(s,368000+vsp-2),def=ib_vt(s,vsp),s0=ib_vp(s,vsp,3) in
  m==0 ? ib_vpush(s0,def) : ib_ints_finish_go(s0,base,idx,def,m,nz);

// Expression parser steps (prefix & infix)
fn ib_parse_iter(s:ints,src:ints,ti:int,ck:int) -> ints =
  let sfi=ib_find_fn_go(s,src) in
  sfi<0 ? ib_fail(s) : ib_adv(ib_opush(ib_queue_fn(s,sfi),4,ck,sfi,0),ti+4,0);

fn ib_pid_call(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let ck=ib_builtin(src,tp,tl) in
  ck==5||ck==30 ? (
    ti+3>=ib_g(s,12)||ib_tk(s,ti+2,0)!=1||ib_tk(s,ti+3,0)!=22 ? ib_fail(s) :
    ib_parse_iter(ib_s2(s,22,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)),src,ti,ck)
  ) :
  ck>=2 ? ib_adv(ib_opush(s,4,ck,0,0),ti+2,0) :
  let cfi=ib_find_fn_go(s,src) in
  cfi<0 ? ib_fail(s) : ib_adv(ib_opush(ib_queue_fn(s,cfi),4,1,cfi,0),ti+2,0);

fn ib_pid_var(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let er=ib_find_env_go(s,src) in
  er>0 ? ib_adv(ib_vpush(s,er),ti+1,1) :
  let osp=ib_g(s,15),at=335000+4*(osp-1) in
  osp>0&&ib_g(s,at)==4&&ib_g(s,at+1)==15&&ib_g(s,at+3)==0&&ib_is_text(src,tp,tl) ?
    ib_adv(ib_ra2(s,41,5,0),ti+1,1) :
  let pi=ib_find_param_go(s,src),pr=pi>=0 ? ib_g(s,30+pi) : 0 in
  pi<0 ? ib_fail(s) :
  pr>0 ? ib_adv(ib_vpush(s,pr),ti+1,1) :
  ib_adv(ints_set(ib_row_alloc(s,1,pi,0,0,ib_g(s,ib_pt_at(ib_g(s,10),pi))),30+pi,ib_g(s,17)+1),ti+1,1);

fn ib_parse_ident_go(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let nextk=ti+1<ib_g(s,12) ? ib_tk(s,ti+1,0) : 0 in
  nextk==20 ? ib_pid_call(s,src,ti,tp,tl) : ib_pid_var(s,src,ti,tp,tl);
fn ib_parse_ident(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  ib_parse_ident_go(ib_s2(s,22,tp,tl),src,ti,tp,tl);

fn ib_copy_lit(s:ints,k:int,src:ints,sp:int,dp:int) -> ints =
  ints_set(s,dp+k,ints_get(src,sp+k,0));

fn ib_emit_text(s:ints,src:ints,tp:int,tl:int) -> ints =
  let raw_len=tl>=2 ? tl-2 : 0, lcur=ib_g(s,479999) in
  lcur<0||lcur+raw_len>32768 ? ib_fail(s) :
  ib_ra2(ints_set(iterate(ib_copy_lit,raw_len,s,src,tp+1,480000+lcur),479999,lcur+raw_len),40,lcur,raw_len);

fn ib_pfx_17_go(s:ints,ti:int,osp:int,at:int,base:int) -> ints =
  ti+1<ib_g(s,12)&&ib_tk(s,ti+1,0)==20&&osp>0&&ib_g(s,at)==4&&ib_g(s,at+1)==3&&ib_g(s,at+3)==0&&base+4<332000 ?
    ib_adv(ib_opush(ib_s4(s,at,9,base,0,0),10,base,0,0),ti+2,0) :
  ti+1<ib_g(s,12)&&ib_tk(s,ti+1,0)==20 ?
    ib_adv(ib_opush(s,4,21,0,0),ti+2,0) : ib_fail(s);

fn ib_pfx_17(s:ints,ti:int) -> ints =
  let osp=ib_g(s,15) in
  ib_pfx_17_go(s,ti,osp,335000+4*(osp-1),ib_g(s,27)+2);
fn ib_pfx21_10(s:ints,osp:int,a1:int) -> ints =
  osp>=2&&ib_g(s,335000+4*(osp-2))==9 ? ib_vpush(ib_opop(ib_s2(s,a1-2,0,0),osp),0) : ib_ra0(ib_opop(ib_s2(s,a1-2,0,0),osp),42);
fn ib_pfx_21_go(s:ints,ti:int,osp:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  tag==10&&a2==0&&a3==0 ? ib_adv(ib_pfx21_10(s,osp,a1),ti+1,1) :
  tag==4&&a1==21&&a3==0 ? ib_adv(ib_ra0(ib_opop(s,osp),42),ti+1,1) :
  tag==4&&a1==1&&a3==0&&ib_g(s,342000+48*a2+2)==0 ?
    ib_adv(ib_emit_call(ib_ra0(ib_opop(s,osp),2),1,a2,1),ti+1,1) : ib_fail(s);

fn ib_pfx_21(s:ints,ti:int) -> ints =
  let osp=ib_g(s,15),at=335000+4*(osp-1),tag=osp>0 ? ib_g(s,at) : 0,a1=osp>0 ? ib_g(s,at+1) : 0,a2=osp>0 ? ib_g(s,at+2) : 0,a3=osp>0 ? ib_g(s,at+3) : 0 in
  ib_pfx_21_go(s,ti,osp,tag,a1,a2,a3);
fn ib_pfx_op(s:ints,ti:int,tk:int) -> ints =
  tk==11&&(ti+2>=ib_g(s,12)||ib_tk(s,ti+1,0)!=1||ib_tk(s,ti+2,0)!=26) ? ib_fail(s) :
  ib_adv(ib_opush(s,tk==20?3:tk==11?7:2,tk==20?0:tk==11?ib_g(s,16):tk,tk==20?0:tk==11?ib_tk(s,ti+1,1):70,tk==11?ib_tk(s,ti+1,2):0),ti+(tk==11?3:1),0);

fn ib_parse_pfx_go(s:ints,src:ints,ti:int,tk:int,tp:int,tl:int) -> ints =
  tk==2||tk==3||tk==13||tk==14 ? ib_adv(tk==2?ib_emit_int(s,src,tp,tl):tk==3?ib_emit_text(s,src,tp,tl):ib_ra0(s,tk==13?18:17),ti+1,1) :
  tk==1 ? ib_parse_ident(s,src,ti,tp,tl) :
  tk==20||tk==37||tk==39||tk==11 ? ib_pfx_op(s,ti,tk) :
  tk==17 ? ib_pfx_17(s,ti) :
  tk==21 ? ib_pfx_21(s,ti) : ib_fail(s);

fn ib_parse_prefix(s:ints,src:ints,ti:int) -> ints =
  ib_parse_pfx_go(s,src,ti,ib_tk(s,ti,0),ib_tk(s,ti,1),ib_tk(s,ti,2));
fn ib_env_push(s:ints,p:int,l:int,r:int) -> ints =
  let esp=ib_g(s,16),at=340000+3*esp in
  esp>=256 ? ib_fail(s) : ints_set(ib_s3(s,at,p,l,r),16,esp+1);

fn ib_let_next(s:ints,at:int,ti:int) -> ints =
  ib_adv(ib_s2(s,at+2,ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)),ti+3,0);

fn ib_ep_vpop(s:ints,vsp:int,a2:int,a3:int) -> ints =
  ib_env_push(ib_vpop(s,vsp),a2,a3,ib_vt(s,vsp));
fn ib_delim_hi_go(s:ints,ti:int,tk:int,osp:int,vsp:int,at:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  tk==21 ? (
    tag==3 ? ib_adv(ib_opop(s,osp),ti+1,1) :
    tag==4 ? ib_adv(ib_emit_call(ib_opop(s,osp),a1,a2,a3+1),ti+1,1) :
    tag==9&&a3==2 ? ib_adv(ib_ints_finish_get(ib_opop(s,osp),a1,ib_g(s,a1-2),ib_g(s,a1-1)),ti+1,1) :
    ib_fail(s)
  ) :
  tk==24 ? (osp!=0||vsp!=1 ? ib_fail(s) : ints_set(s,11,ti+1)) : ib_fail(s);
fn ib_delim_mid(s:ints,ti:int,tk:int,osp:int,vsp:int,at:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  tk==22 ? (
    tag==4||tag==9 ? ib_adv(ints_set(s,at+3,a3+1),ti+1,0) :
    tag==7&&vsp>=1&&ti+2<ib_g(s,12)&&ib_tk(s,ti+1,0)==1&&ib_tk(s,ti+2,0)==26 ?
      ib_let_next(ib_ep_vpop(s,vsp,a2,a3),at,ti) : ib_fail(s)
  ) :
  tk==12 ? (tag!=7||vsp<1 ? ib_fail(s) : ib_adv(ints_set(ib_ep_vpop(s,vsp,a2,a3),at,8),ti+1,0)) :
  ib_delim_hi_go(s,ti,tk,osp,vsp,at,tag,a1,a2,a3);

fn ib_delim_hi(s:ints,ti:int,tk:int,osp:int,vsp:int,at:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  ib_g(s,0)!=1 ? s :
  (tk==22||tk==21)&&tag==10&&vsp>=1 ? ib_ints_save(s,at,a1,a2,a3,ib_vt(s,vsp),tk==21?1:0,ti) :
  tk==23 ? (tag!=5||vsp<1 ? ib_fail(s) : ib_adv(ib_vpop(ib_set2(s,at,6,at+2,ib_vt(s,vsp)),vsp),ti+1,0)) :
  ib_delim_mid(s,ti,tk,osp,vsp,at,tag,a1,a2,a3);

fn ib_parse_delim_go(s:ints,ti:int,tk:int) -> ints =
  let osp=ib_g(s,15),vsp=ib_g(s,14),at=335000+4*(osp-1),
      tag=osp>0 ? ib_g(s,at) : 0,a1=osp>0 ? ib_g(s,at+1) : 0,a2=osp>0 ? ib_g(s,at+2) : 0,a3=osp>0 ? ib_g(s,at+3) : 0 in
  ib_delim_hi(s,ti,tk,osp,vsp,at,tag,a1,a2,a3);
fn ib_parse_qmark(s:ints,ti:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<1 ? ib_fail(s) :
  ib_adv(ib_opush(ib_vpop(s,vsp),5,ib_vt(s,vsp),0,0),ti+1,0);

fn ib_parse_infix(s:ints,ti:int) -> ints =
  let tk=ib_tk(s,ti,0),pr=ib_prec(tk) in
  pr>0 ? ib_adv(ib_opush(ib_reduce(s,pr),1,tk,pr,0),ti+1,0) :
  tk==27 ? ib_parse_qmark(ib_reduce(s,10),ti) :
  ib_parse_delim_go(ib_reduce(s,0),ti,tk);

fn ib_parse_step(s:ints,k:int,src:ints) -> ints =
  let ti=ib_g(s,11),ed=ib_g(s,12) in
  ib_g(s,0)!=1||ti>ed ? s :
  ib_g(s,13)==0 ? ib_parse_prefix(s,src,ti) : ib_parse_infix(s,ti);

// Compile one queued function into 61423 format
fn ib_write_ptypes(s:ints,k:int,hdr:int,fb:int) -> ints =
  let t=ib_g(s,ib_pt_at(ib_g(s,10),k)),off=k<6 ? k : k<12 ? k-6 : k-12,
      v=k<6 ? t : k<12 ? ib_g(s,hdr+9+off)+8*t : ib_g(s,hdr+9+off)+64*t in
  ib_set2(s,30+k,0,hdr+9+off,v);

fn ib_compile_fn_done(s:ints,hdr:int) -> ints =
  ib_g(s,0)!=1||ib_g(s,17)<1||ib_g(s,14)!=1 ? ib_fail(s) :
  ib_s2(s,hdr+5,ib_g(s,17),ib_g(s,368000));

fn ib_cfn_s1(s0:ints,hdr:int,ar:int,fi:int,fb:int) -> ints =
  ar==0 ? ints_set(s0,hdr+9,1) : iterate(ib_write_ptypes,ar,ints_set(s0,10,fi),hdr,fb);
fn ib_compile_fn_run(s:ints,src:ints,fi:int,fb:int,hdr:int,ar:int,b0:int,b1:int) -> ints =
  let ear=ar==0 ? 1 : ar in
  ib_compile_fn_done(
    iterate(ib_parse_step,b1-b0+1,
      ib_set2(ib_s5(ib_s4(ib_cfn_s1(ib_s2(ib_s5(s,hdr,ib_g(s,fb+7),0,0,2,hdr-2048+15),hdr+7,ear,ib_g(s,fb+3)),hdr,ar,fi,fb),10,fi,b0,b1,0),13,0,0,0,0,0),8,hdr+15,27,329000),
      src),
    hdr);

fn ib_compile_fn(s:ints,q:int,src:ints) -> ints =
  ib_g(s,0)!=1||q>=ib_g(s,6) ? s :
  let fi=ib_g(s,367000+q),fb=342000+48*fi,hdr=ib_g(s,8),ar=ib_g(s,fb+2),
      b0=ib_g(s,fb+4),b1=ib_g(s,fb+5) in
  hdr+15>315000||ar<0||ar>18||b0<=0||b1<b0 ? ib_fail(s) :
  ib_compile_fn_run(s,src,fi,fb,hdr,ar,b0,b1);
fn ib_copy_pool_out(s:ints,k:int,oc:int) -> ints =
  ints_set(s,oc+k,ib_g(s,480000+k));

fn ib_finish(s:ints,n:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let qc=ib_g(s,6),tr=ib_g(s,9),oc=ib_g(s,8),ln=oc-2048,
      pl=ib_g(s,479999),tot=ln+pl,
      tfi=ib_g(s,21),esym=ib_g(s,342000+48*tfi+7) in
  qc<1||tr<1||tr>28200||pl<0||pl>32768||8+15*qc+11*tr!=ln||oc+pl>340000 ? ib_fail(s) :
  let s1=iterate(ib_copy_pool_out,pl,s,oc) in
  ints_set(ib_s4(ib_s4(s1,2048,61423,1,qc,tr),2052,esym,tot,ib_g(s,5)+2,pl),1,tot);

fn ib_build_after_scan(s:ints,src:ints,n:int,ordinal:int) -> ints =
  let fc=ib_g(s,5),tfi=ordinal<0 ? fc-1 : ordinal in
  ib_g(s,0)!=1||ib_g(s,20)!=0||fc<1||tfi<0||tfi>=fc ? ib_fail(s) :
  ib_finish(iterate(ib_compile_fn,512,ib_queue_fn(ib_set2(ib_set2(s,6,0,8,2056),9,0,21,tfi),tfi),src),n);

fn ib_after_lex(s:ints,src:ints,n:int,ordinal:int) -> ints =
  ib_build_after_scan(iterate(ib_scan_tok,ib_g(s,2),s,src),src,n,ordinal);

fn gs_source_inventory_build(s:ints,src:ints,n:int,ordinal:int) -> ints =
  ints_len(s)!=1048576||n<1||n>ints_len(src)||n>262144 ? ints_set(s,0,0) :
  ib_after_lex(ib_lex_end(iterate(ib_lex_byte,n,ints_set(ib_st(ib_set2(ib_set2(s,0,1,2,0),4,0,5,0),0),479999,0),src),src,n),src,n,ordinal);
