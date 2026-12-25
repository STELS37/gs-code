import "arena-ops.gs";
// Native GS source-to-inventory compiler (raw ASCII bytes -> 61423 inventory).
// Self-contained Stage 1 frontend enabling full 5-stage self-reproduction with zero Stage-0 seed.
fn ib_fail(s:ints) -> ints = ints_set(s,0,0);
fn ib_eq_step(ok:int,i:int,src:ints,a:int,b:int) -> int =
  ok==1&&ib_c(src,a+i)==ints_get(src,b+i,-2) ? 1 : 0;
fn ib_eq(src:ints,a:int,al:int,b:int,bl:int) -> bool =
  al==bl&&(al==0||(ib_c(src,a)==ints_get(src,b,-2)&&(al==1||(ib_c(src,a+al-1)==ints_get(src,b+al-1,-2)&&iterate(ib_eq_step,al-2,1,src,a+1,b+1)==1))));

fn ib_p2(src:ints,p:int) -> int = ib_c(src,p)+128*ib_c(src,p+1);
fn ib_p3(src:ints,p:int) -> int = ib_p2(src,p)+16384*ib_c(src,p+2);
fn ib_kw_go(src:ints,p:int,l:int,a:int,a2:int) -> int =
  l==2 ? (a2==14182 ? 10 : a2==14185 ? 12 : 1) :
  l==3 ? (a==1913580 ? 11 : a==1914729 ? 15 : 1) :
  l==4 ? (let c=ib_c(src,p+3) in a==1931636&&c==101 ? 13 : a==1832930&&c==108 ? 16 : a==1914729&&c==115 ? 17 : a==1668342&&c==119 ? 50 : a==1931109&&c==109 ? 54 : 1) :
  l==5 ? (let t=ib_p2(src,p+3) in a==1781990&&t==13043 ? 14 : a==1913069&&t==13411 ? 55 : 1) :
  l==6&&a==1635058&&ib_p3(src,p+3)==1653103 ? 51 :
  l==6&&a==1684325&&ib_p3(src,p+3)==1913317 ? 53 :
  l==8&&a==1864434&&ib_p3(src,p+3)==1881333&&ib_p2(src,p+6)==14821 ? 18 :
  l==8&&a==1914082&&ib_p3(src,p+3)==1668326&&ib_p2(src,p+6)==12908 ? 52 :
  l==7&&a==1898341&&ib_p3(src,p+3)==1669493&&ib_c(src,p+6)==115 ? 19 : 1;

fn ib_builtin(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  a==1914729&&ib_p2(src,p+3)==12275 ?
    (let t=ib_p3(src,p+5) in
      l==8 ? (t==1815276?2:t==1913575?3:t==1913587?4:1) :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 29 : 1) :
  l==7&&a==1669737&&ib_p3(src,p+3)==1913074&&ib_c(src,p+6)==101 ? 5 :
  l==4&&a==1783782&&ib_c(src,p+3)==100 ? 30 :
  a==825845 ?
    (l==3 ? 23 : ib_c(src,p+3)!=95 ? 1 :
      let t=ib_p3(src,p+4) in
      l==7 ? (t==1652577?6:t==1782899?8:t==1881203?9:t==1882104?18:t==1914862?19:t==1651297?20:t==1620723?22:t==1784557?24:1) :
      l==6&&ib_p2(src,p+4)==14703 ? 7 :
      l==8&&t==1914866 ? (let c=ib_c(src,p+7) in c==114?25:c==108?26:1) :
      l==10&&t==1784557&&ib_p3(src,p+7)==1733727 ? 28 :
      l==13&&t==1914866&&ib_p2(src,p+7)==12268&&ib_p3(src,p+9)==1732848&&ib_c(src,p+12)==114 ? 27 : 1) :
  a==1979124&&ib_p2(src,p+3)==12276 ?
    (let t=ib_p3(src,p+5) in
      l==8 ? (t==1815276?10:t==1913575?12:1) :
      l==7&&ib_p2(src,p+5)==14945 ? 11 :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 13 :
      l==10&&t==1734259&&ib_p2(src,p+8)==13027 ? 14 : 1) :
  a==1864435 ?
    (l==3 ? 15 : l==7&&ib_c(src,p+3)==95 ? (let t=ib_p3(src,p+4) in t==1815276?16:t==1913575?17:1) : 1) :
  a==1734243 ?
    (l==8&&ib_p3(src,p+3)==1880287&&ib_p2(src,p+6)==12775 ? 31 :
     l==13&&ib_p3(src,p+3)==1880287&&ib_p3(src,p+6)==1571687&&ib_p3(src,p+9)==1916130&&ib_c(src,p+12)==101 ? 32 :
     l==12&&ib_p3(src,p+3)==1880287&&ib_p3(src,p+6)==1571687&&ib_p3(src,p+9)==1882736 ? 38 : 1) :
  a==1899763 ?
    (l==8&&ib_p3(src,p+3)==1979103&&ib_p2(src,p+6)==14953 ? 33 :
     l==9&&ib_p3(src,p+3)==1782239&&ib_p3(src,p+6)==1669615 ? 34 :
     l==8&&ib_p3(src,p+3)==1669471&&ib_p2(src,p+6)==12897 ? 35 :
     l==9&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737 ? 36 :
     l==10&&ib_p3(src,p+3)==1849311&&ib_p3(src,p+6)==1603429&&ib_c(src,p+9)==116 ? 37 :
     l==9&&ib_p3(src,p+3)==1734751&&ib_p3(src,p+6)==832240 ? 39 :
     l==9&&ib_p3(src,p+3)==1686367&&ib_p3(src,p+6)==1767791 ? 40 :
     l==10&&ib_p3(src,p+3)==1979103&&ib_p3(src,p+6)==1946085&&ib_c(src,p+9)==101 ? 41 :
     l==9&&ib_p3(src,p+3)==1604575&&ib_p3(src,p+6)==866921 ? 42 :
     l==17&&ib_p3(src,p+3)==1782239&&ib_p3(src,p+6)==1765871&&ib_p3(src,p+9)==1668063&&ib_p3(src,p+12)==1735284&&ib_p2(src,p+15)==13037 ? 43 : 1) : 1;
fn ib_tok(s:ints,k:int,p:int,l:int) -> ints =
  let tc=arena_get_or_neg1(s,2),at=520000+3*tc in
  arena_get_or_neg1(s,0)!=1||tc>=131000 ? ib_fail(s) :
  ints_set(ib_s3(s,at,k,p,l),2,tc+1);

fn ib_tok0(s:ints,k:int,p:int,l:int) -> ints = ib_tok(ints_set(s,4,0),k,p,l);
fn ib_adv(s:ints,t:int,m:int) -> ints = ib_set2(s,11,t,13,m);
fn ib_tk(s:ints,t:int,f:int) -> int = arena_get_or_neg1(s,520000+f+3*t);
fn ib_vt(s:ints,v:int) -> int = arena_get_or_neg1(s,368000+v-1);
fn ib_c(src:ints,p:int) -> int = arena_get_or_neg1(src,p);
fn ib_vpop(s:ints,v:int) -> ints = ints_set(s,14,v-1);
fn ib_vp(s:ints,v:int,k:int) -> ints = ints_set(s,14,v-k);
fn ib_opop(s:ints,o:int) -> ints = ints_set(s,15,o-1);
fn ib_st(s:ints,v:int) -> ints = ints_set(s,20,v);
fn ib_set2(s:ints,a:int,b:int,c:int,d:int) -> ints = ints_set(ints_set(s,a,b),c,d);
fn ib_lex_start(s:ints,i:int,c:int) -> ints =
  c==32||c==9||c==10||c==13 ? ints_set(s,4,0) :
  ((c>=97&&c<=122)||(c>=65&&c<=90)||c==95)||(c>=48&&c<=57) ? (ib_set2(s,4,(c>=48&&c<=57?2:1),19,i)) :
  c==47 ? ints_set(s,4,4) :
  c==34||c==45||c>=60&&c<=62||c==33||c==124||c==38 ? (ib_set2(s,4,(c==34?6:5),19,(c==34?i:c))) :
  let op=c>=40&&c<=41 ? c-20 : c==44 ? 22 : c>=58&&c<=59 ? c-35 : c==63 ? 27 : c==43 ? 36 : c==42 ? 38 : c==37 ? 43 : c==94 ? 45 : c==46 ? 60 : c==123 ? 61 : c==125 ? 62 : c==91 ? 63 : c==93 ? 64 : 0 in
  op>0 ? ib_tok0(s,op,i,1) : ib_fail(s);
fn ib_lex_flush_op(s:ints,i:int,c:int,prev:int) -> ints =
  let k2=c==61?(prev>=60&&prev<=62?(prev==61?30:prev-27):prev==33?31:0):prev==45&&c==62?25:prev==61&&c==62?65:prev==124&&c==124?28:prev==38&&c==38?29:prev==62&&c==62?41:prev==60&&c==60?46:0 in
  k2>0 ? ib_tok0(s,k2,i-1,2) :
  let k=prev>=60&&prev<=62?(prev==61?26:prev-28):prev==45?37:prev==33?39:prev==38?40:prev==124?44:0 in
  k==0 ? ib_fail(s) : ib_lex_start(ib_tok0(s,k,i-1,1),i,c);
fn ib_lex_byte_go(s:ints,src:ints,i:int,st:int,c:int) -> ints =
  st==1 ? (((c>=97&&c<=122)||c==95||(c>=48&&c<=57)||(c>=65&&c<=90)) ? s :
    let p=arena_get_or_neg1(s,19),l=i-p in
    ib_lex_start(ib_tok0(s,(l>=2&&l<=8 ? (let a2=ib_p2(src,p) in ib_kw_go(src,p,l,(l==2 ? 0 : a2+16384*ib_c(src,p+2)),a2)) : 1),p,l),i,c)) :
  st==0 ? (c==32||c==10||c==13||c==9 ? s : ib_lex_start(s,i,c)) :
  st==2 ? (c>=48&&c<=57 ? s : let p=arena_get_or_neg1(s,19) in ib_lex_start(ib_tok0(s,2,p,i-p),i,c)) :
  st==3 ? (c==10 ? ints_set(s,4,0) : s) :
  st==4 ? (c==47 ? ints_set(s,4,3) : ib_lex_start(ib_tok0(s,42,i-1,1),i,c)) :
  st==6 ? (c==92 ? ints_set(s,4,7) : c==34 ? let p=arena_get_or_neg1(s,19) in ib_tok0(s,3,p,i-p+1) : s) :
  st==7 ? ints_set(s,4,6) :
  ib_lex_flush_op(s,i,c,arena_get_or_neg1(s,19));

fn ib_lex_byte(s:ints,i:int,src:ints) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s :
  ib_lex_byte_go(s,src,i,arena_get_or_neg1(s,4),ints_get(src,i,0));
fn ib_lex_end_go(s:ints,src:ints,n:int,st:int,p:int) -> ints =
  st==0||st==3 ? s :
  st>=1&&st<=2 ? ib_tok0(s,st==1?(ib_kw_go(src,p,(n-p),ib_p3(src,p),ib_p2(src,p))):2,p,n-p) :
  st==5 ? ib_lex_flush_op(s,n,32,p) : st==4 ? ib_tok0(s,42,n-1,1) : ib_fail(s);

fn ib_type_code_src(src:ints,tk:int,tp:int,tl:int) -> int =
  tk==1 ? ((tl==4&&ib_p3(src,tp)==1979124&&ib_c(src,tp+3)==116) ? 5 : tl==3&&ib_p3(src,tp)==1864435 ? 6 : 0) : (tk==15 ? 1 : tk==16 ? 2 : tk==17 ? 4 : 0);

fn ib_pf_at(fi:int,k:int,m:int) -> int = k<12 ? 380008+48*fi+12*m+k : 431988+8192*m+8*fi+k;
fn ib_pdec_step(acc:int,i:int,src:ints,p:int) -> int = acc*10+(ib_c(src,p+i)-48);
fn ib_pdec(src:ints,p:int,l:int) -> int = iterate(ib_pdec_step,l,0,src,p);
fn ib_is_stride(src:ints,p:int,l:int) -> bool = l==6&&ib_p3(src,p)==1882739&&ib_p3(src,p+3)==1667689;
fn ib_fld_commit(s:ints,off:int,sh:int,w:int) -> ints =
  let fdc=arena_get_or_neg1(s,29),fb=913000+8*fdc in
  fdc>=250 ? ib_fail(s) :
  ints_set(ib_s4(ib_s4(s,fb,arena_get_or_neg1(s,915001),arena_get_or_neg1(s,915004),arena_get_or_neg1(s,915005),off),fb+4,sh,w,arena_get_or_neg1(s,915002),arena_get_or_neg1(s,915000)),29,fdc+1);
fn ib_find_fld_step(found:int,k:int,s:ints,src:ints,p:int,l:int) -> int =
  found>=0 ? found :
  let fb=913000+8*k,fl=arena_get_or_neg1(s,fb+2) in
  fl==l&&ib_eq(src,arena_get_or_neg1(s,fb+1),fl,p,l) ? k : -1;
fn ib_find_fld(s:ints,src:ints,p:int,l:int) -> int =
  let fdc=arena_get_or_neg1(s,29) in
  fdc<=0 ? -1 : iterate(ib_find_fld_step,fdc,-1,s,src,p,l);
fn ib_emit_c64(s:ints,v:int) -> ints =
  let oc=arena_get_or_neg1(s,8),s0=ib_row_alloc(s,2,0,0,0,0) in
  ib_s4(ib_s4(s0,oc+3,v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255),oc+7,(v>>32)&255,(v>>40)&255,(v>>48)&255,(v>>56)&255);
fn ib_emit_rc(s:ints,op:int,r:int,v:int) -> ints =
  let rc=arena_get_or_neg1(s,17)+1 in
  ib_row_alloc(ib_vpop1(ib_emit_c64(s,v)),op,r,rc,0,0);
fn ib_emit_bf_get2(s:ints,r:int,w:int) -> ints =
  w<64 ? ib_emit_rc(ib_vpop1(s),49,r,(1<<w)-1) : s;
fn ib_emit_bf_get(s:ints,sh:int,w:int) -> ints =
  sh>0 ? (let r=ib_vt(s,arena_get_or_neg1(s,14)) in ib_emit_bf_get2(ib_emit_rc(ib_vpop1(s),52,r,sh),arena_get_or_neg1(s,17)+2,w)) : ib_emit_bf_get2(s,ib_vt(s,arena_get_or_neg1(s,14)),w);
fn ib_emit_fld_idx2(s:ints,off:int) -> ints =
  off!=0 ? ib_emit_rc(ib_vpop1(s),3,ib_vt(s,arena_get_or_neg1(s,14)),off) : s;
fn ib_emit_fld_idx(s:ints,idx:int,off:int,st:int) -> ints =
  idx==0 ? ib_emit_c64(s,off) :
  st>1 ? ib_emit_fld_idx2(ib_emit_rc(s,5,idx,st),off) :
  (off!=0 ? ib_emit_rc(s,3,idx,off) : ib_vpush(s,idx));
fn ib_emit_fld_get_fin(s:ints,base:int,r_idx:int,sh:int,w:int,kd:int) -> ints =
  let r_z=ib_vt(s,arena_get_or_neg1(s,14)),s3=ib_row_alloc(ib_vp(s,arena_get_or_neg1(s,14),2),26,base,r_idx,r_z,0) in
  kd==3 ? ib_emit_bf_get(s3,sh,w) : s3;
fn ib_emit_fld_get2(s:ints,base:int,sh:int,w:int,kd:int) -> ints =
  ib_emit_fld_get_fin(ib_emit_c64(s,0),base,ib_vt(s,arena_get_or_neg1(s,14)),sh,w,kd);
fn ib_emit_fld_get(s:ints,base:int,idx:int,fi:int) -> ints =
  let fb=913000+8*fi,off=arena_get_or_neg1(s,fb+3),sh=arena_get_or_neg1(s,fb+4),w=arena_get_or_neg1(s,fb+5),st=arena_get_or_neg1(s,fb+6),kd=arena_get_or_neg1(s,fb+7) in
  ib_emit_fld_get2(ib_emit_fld_idx(s,idx,off,st),base,sh,w,kd);
fn ib_emit_bf_set_end(s:ints,base:int,r_idx:int) -> ints =
  let r_m=ib_vt(s,arena_get_or_neg1(s,14)) in
  ib_row_alloc(ib_vp(s,arena_get_or_neg1(s,14),2),23,base,r_idx,r_m,0);
fn ib_emit_bf_set_fin(s:ints,base:int,r_idx:int,r_clr:int) -> ints =
  let r_vs=ib_vt(s,arena_get_or_neg1(s,14)) in
  ib_emit_bf_set_end(ib_row_alloc(ib_vp(s,arena_get_or_neg1(s,14),2),50,r_clr,r_vs,0,0),base,r_idx);
fn ib_emit_bf_set_vs(s:ints,base:int,r_idx:int,r_clr:int,sh:int) -> ints =
  let r_vm=ib_vt(s,arena_get_or_neg1(s,14)) in
  sh>0 ? ib_emit_bf_set_fin(ib_emit_rc(ib_vpop1(s),53,r_vm,sh),base,r_idx,r_clr) : ib_emit_bf_set_fin(s,base,r_idx,r_clr);
fn ib_emit_bf_set_clr(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int) -> ints =
  ib_emit_bf_set_vs(ib_emit_rc(s,49,val,mask),base,r_idx,ib_vt(s,arena_get_or_neg1(s,14)),sh);
fn ib_emit_bf_set_old(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int,inv:int) -> ints =
  ib_emit_bf_set_clr(ib_emit_rc(ib_vpop1(s),49,ib_vt(s,arena_get_or_neg1(s,14)),inv),base,r_idx,val,sh,mask);
fn ib_emit_bf_set_z(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int,inv:int) -> ints =
  ib_emit_bf_set_old(ib_row_alloc(ib_vpop1(s),26,base,r_idx,ib_vt(s,arena_get_or_neg1(s,14)),0),base,r_idx,val,sh,mask,inv);
fn ib_emit_bf_set(s:ints,base:int,r_idx:int,val:int,sh:int,w:int) -> ints =
  let mask=(1<<w)-1,inv=(0-1)^(mask<<sh) in
  ib_emit_bf_set_z(ib_emit_c64(s,0),base,r_idx,val,sh,mask,inv);
fn ib_emit_fld_set2(s:ints,base:int,val:int,sh:int,w:int,kd:int) -> ints =
  let r_idx=ib_vt(s,arena_get_or_neg1(s,14)) in
  kd!=3 ? ib_row_alloc(ib_vpop1(s),23,base,r_idx,val,0) : ib_emit_bf_set(s,base,r_idx,val,sh,w);
fn ib_emit_fld_set(s:ints,base:int,idx:int,fi:int,val:int) -> ints =
  let fb=913000+8*fi,off=arena_get_or_neg1(s,fb+3),sh=arena_get_or_neg1(s,fb+4),w=arena_get_or_neg1(s,fb+5),st=arena_get_or_neg1(s,fb+6),kd=arena_get_or_neg1(s,fb+7) in
  ib_emit_fld_set2(ib_emit_fld_idx(s,idx,off,st),base,val,sh,w,kd);
fn ib_find_enum_step(found:int,k:int,s:ints,src:ints,p:int,l:int) -> int =
  found>=0 ? found :
  let eb=915020+4*k,el=arena_get_or_neg1(s,eb+1) in
  el==l&&ib_eq(src,arena_get_or_neg1(s,eb),el,p,l) ? k : -1;
fn ib_find_enum(s:ints,src:ints,p:int,l:int) -> int =
  let ec=arena_get_or_neg1(s,915011) in
  ec<=0 ? -1 : iterate(ib_find_enum_step,ec,-1,s,src,p,l);
fn ib_find_var_step(found:int,k:int,s:ints,src:ints,ei:int,p:int,l:int) -> int =
  found>=0 ? found :
  let vb=915200+4*k in
  arena_get_or_neg1(s,vb)==ei&&arena_get_or_neg1(s,vb+2)==l&&ib_eq(src,arena_get_or_neg1(s,vb+1),l,p,l) ? k : -1;
fn ib_find_var(s:ints,src:ints,ei:int,p:int,l:int) -> int =
  let vc=arena_get_or_neg1(s,915012) in
  ei<0||vc<=0 ? -1 : iterate(ib_find_var_step,vc,-1,s,src,ei,p,l);
fn ib_type_code_enum(s:ints,src:ints,tk:int,tp:int,tl:int) -> int =
  tk==1&&ib_find_enum(s,src,tp,tl)>=0 ? 1 : ib_type_code_src(src,tk,tp,tl);
fn ib_enum_var_commit(s:ints,src:ints,val:int) -> ints =
  let ec=arena_get_or_neg1(s,915011),ei=ec-1,vc=arena_get_or_neg1(s,915012),
      vp=arena_get_or_neg1(s,915013),vl=arena_get_or_neg1(s,915014),
      eb=915020+4*ei,evc=arena_get_or_neg1(s,eb+3) in
  vc>=256||evc>=63||ib_find_var(s,src,ei,vp,vl)>=0 ? ib_fail(s) :
  ints_set(ib_set2(ib_s4(s,915200+4*vc,ei,vp,vl,val),915012,vc+1,915015,val+1),eb+3,evc+1);
fn ib_scan_enum(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==40 ? (tk!=1||ib_find_enum(s,src,tp,tl)>=0 ? ib_fail(s) :
    let ec=arena_get_or_neg1(s,915011),vc=arena_get_or_neg1(s,915012) in
    ec>=16 ? ib_fail(s) : ib_st(ib_set2(ib_s4(s,915020+4*ec,tp,tl,vc,0),915011,ec+1,915015,0),41)) :
  st==41 ? (tk==61 ? ib_st(s,42) : ib_fail(s)) :
  st==42 ? (tk==62 ? ib_st(s,0) : tk==22||tk==24 ? s :
    tk==1 ? ib_st(ib_s2(s,915013,tp,tl),43) : ib_fail(s)) :
  st==43 ? (tk==26 ? ib_st(s,44) :
    tk==22 ? ib_st(ib_enum_var_commit(s,src,arena_get_or_neg1(s,915015)),42) :
    tk==62 ? ib_st(ib_enum_var_commit(s,src,arena_get_or_neg1(s,915015)),0) : ib_fail(s)) :
  st==44 ? (tk==2 ? ib_st(ib_enum_var_commit(s,src,ib_pdec(src,tp,tl)),45) : ib_fail(s)) :
  st==45 ? (tk==22 ? ib_st(s,42) : tk==62 ? ib_st(s,0) : ib_fail(s)) :
  ib_fail(s);
fn ib_match_pat(s:ints,src:ints,ti:int) -> ints =
  let md=arena_get_or_neg1(s,915017),mb=916300+8*(md-1),
      ed=arena_get_or_neg1(s,12),tk0=ti<ed ? ib_tk(s,ti,0) : 0,
      tp0=ti<ed ? ib_tk(s,ti,1) : 0,tl0=ti<ed ? ib_tk(s,ti,2) : 0 in
  md<1||arena_get_or_neg1(s,mb+3)!=0 ? ib_fail(s) :
  tk0==1&&tl0==1&&ib_c(src,tp0)==95&&ti+1<ed&&ib_tk(s,ti+1,0)==65 ?
    ib_adv(ib_opush(ib_set2(s,mb+3,1,mb+7,1),14,md-1,0,0),ti+2,0) :
  tk0==1&&ti+3<ed&&ib_tk(s,ti+1,0)==60&&ib_tk(s,ti+2,0)==1&&ib_tk(s,ti+3,0)==65 ?
    (let ei=ib_find_enum(s,src,tp0,tl0),prev_ei=arena_get_or_neg1(s,mb+1),
         vi=ib_find_var(s,src,ei,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)) in
     ei<0||vi<0||(prev_ei>=0&&prev_ei!=ei) ? ib_fail(s) :
     let voff=vi-arena_get_or_neg1(s,915020+4*ei+2),
         bit=1<<voff,mask=arena_get_or_neg1(s,mb+2),val=arena_get_or_neg1(s,915200+4*vi+3) in
     (mask&bit)!=0 ? ib_fail(s) :
     ib_adv(ib_opush(ib_s2(ib_s2(s,mb+1,ei,mask|bit),mb+6,val,0),14,md-1,0,0),ti+4,0)) :
  ib_fail(s);
fn ib_match_fold_step(s:ints,k:int,scrut:int,ab:int,ac:int) -> ints =
  let pi=ab+2*(ac-1-k),val=arena_get_or_neg1(s,pi),rv=arena_get_or_neg1(s,pi+1),
      vsp=arena_get_or_neg1(s,14),acc=ib_vt(s,vsp),rk=arena_get_or_neg1(s,17)+1 in
  ib_row_alloc(ib_vpop1(ib_row_alloc(ib_vpop1(ib_emit_c64(ib_vpop(s,vsp),val)),11,scrut,rk,0,0)),16,rk+1,rv,acc,0);
fn ib_match_arm_end(s:ints,src:ints,ti:int,tk:int,osp:int,vsp:int) -> ints =
  let md=arena_get_or_neg1(s,915017),mb=916300+8*(md-1),
      scrut=arena_get_or_neg1(s,mb),ei=arena_get_or_neg1(s,mb+1),
      mask=arena_get_or_neg1(s,mb+2),wc=arena_get_or_neg1(s,mb+3),
      ab=arena_get_or_neg1(s,mb+4),ac=arena_get_or_neg1(s,mb+5),
      cur_val=arena_get_or_neg1(s,mb+6),cur_wc=arena_get_or_neg1(s,mb+7),
      asp=arena_get_or_neg1(s,915018),arm_r=ib_vt(s,vsp) in
  vsp<1||md<1 ? ib_fail(s) :
  tk==22 ? (cur_wc!=0||asp>=256 ? ib_fail(s) :
    let s1=ib_set2(ib_s2(ib_vpop(ib_opop(s,osp),vsp),916500+2*asp,cur_val,arm_r),915018,asp+1,mb+5,ac+1) in
    ib_match_pat(s1,src,ti+1)) :
  tk==62 ? (
    let vc=ei>=0 ? arena_get_or_neg1(s,915020+4*ei+3) : 0,
        all_m=vc>=63 ? -1 : ((1<<vc)-1),
        ok=(wc==1&&cur_wc==1)||(wc==0&&vc>0&&mask==all_m) in
    !ok ? ib_fail(s) :
    let s0=ib_opop(s,osp),
        s1=ac>0 ? iterate(ib_match_fold_step,ac,s0,scrut,916500+2*ab,ac) : s0 in
    ib_adv(ib_set2(s1,915017,md-1,915018,ab),ti+1,1)
  ) : ib_fail(s);
fn ib_scan_rec(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==20 ? (tk==1 ? ib_st(ib_s2(s,915008,tp,tl),21) : ib_fail(s)) :
  st==21 ? (tk==61 ? ib_st(ints_set(s,915003,0),22) : tk==1&&ib_is_stride(src,tp,tl) ? ib_st(s,26) : ib_fail(s)) :
  st==26 ? (tk==2 ? ib_st(ints_set(s,915002,ib_pdec(src,tp,tl)),21) : ib_fail(s)) :
  st==22 ? (tk==62 ? ib_st(s,0) : tk==22||tk==24 ? s : tk==1 ? ib_st(ib_s2(s,915004,tp,tl),23) : ib_fail(s)) :
  st==23 ? (tk==23 ? ib_st(s,24) : ib_fail(s)) :
  st==24 ? (tk==2 ? ib_st(ints_set(s,915006,ib_pdec(src,tp,tl)),25) :
    (tk>=15&&tk<=17||tk==1) ? (let ao=arena_get_or_neg1(s,915003) in ib_st(ints_set(ib_fld_commit(s,ao,0,64),915003,ao+1),22)) : ib_fail(s)) :
  st==25 ? (let n1=arena_get_or_neg1(s,915006),kd=arena_get_or_neg1(s,915000) in
    tk==60 ? ib_st(s,27) :
    tk==22||tk==24||tk==62 ? ib_st((kd==3 ? ib_fld_commit(s,0,n1,1) : ib_fld_commit(s,n1,0,64)),tk==62?0:22) : ib_fail(s)) :
  st==27 ? (tk==60 ? s : tk==2 ? (let n1=arena_get_or_neg1(s,915006),n2=ib_pdec(src,tp,tl) in
    n2<n1||n2>=64 ? ib_fail(s) : ib_st(ib_fld_commit(s,0,n1,n2-n1+1),22)) : ib_fail(s)) :
  ib_fail(s);
fn ib_scan_st9_go(s:ints,tk:int,ti:int,fb:int,fc:int,pd:int,ld:int) -> ints =
  tk>=20&&tk<=21 ? ints_set(s,21,tk==20 ? pd+1 : pd>0 ? pd-1 : 0) :
  pd!=0 ? s :
  tk>=11&&tk<=12 ? ints_set(s,28,tk==11 ? ld+1 : ld>0 ? ld-1 : 0) :
  tk==19 ? ints_set(s,26,1) :
  tk==30&&arena_get_or_neg1(s,26)==1&&arena_get_or_neg1(s,fb+4)==0 ? ints_set(s,fb+4,ti+1) :
  tk==26&&ld==0 ? ib_st(ints_set(s,fb+4,ti+1),10) :
  tk==24 ? ib_st(ib_set2(s,fb+5,arena_get_or_neg1(s,fb+4)>0 ? ti : 0,5,fc+1),0) : s;

fn ib_scan_lo(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int,ar:int) -> ints =
  st==2||st==4||st==6 ? (tk==(st==2?20:st+19) ? ib_st(s,st==6?8:st+1) : ib_fail(s)) :
  st==3 ? (tk==21 ? ib_st(s,6) : tk==1 ? ib_st(ar<20 ? ib_set2(s,ib_pf_at(fc,ar,1),tp,ib_pf_at(fc,ar,2),tl) : s,4) : ib_fail(s)) :
  (st==5||st==8 ? (let tc=ib_type_code_enum(s,src,tk,tp,tl) in
  st==5 ? ib_st(ar<20 ? ib_set2(s,ib_pf_at(fc,ar,0),tc,fb+2,ar+1) : ints_set(s,fb+2,ar+1),tc==6 ? 11 : 7) :
  ib_st(ints_set(ib_set2(ib_s2(s,fb+3,tc,0),21,0,26,0),28,0),tc==6 ? 12 : 9)) :
  st>=11&&st<=12 ? (tk==21 ? ib_st(s,st==11?7:9) : s) :
  st==7 ? (tk>=21&&tk<=22 ? ib_st(s,tk==22?3:6) : ib_fail(s)) :
  st==9 ? (ib_scan_st9_go(s,tk,ti,fb,fc,arena_get_or_neg1(s,21),arena_get_or_neg1(s,28))) :
  st==10 ? (tk==24 ? ib_st(ib_set2(s,fb+5,ti,5,fc+1),0) : s) :
  ib_fail(s));

fn ib_b7(v:int) -> int = v>=0&&v<128 ? v : 0;
fn ib_fn_slot(src:ints,p:int,l:int) -> int =
  (ib_b7(ib_c(src,p))*31+ib_b7(ib_c(src,p+l-1))*17+ib_b7(ib_c(src,p+(l>=3?2:0)))*13+ib_b7(l)*7) & 4095;
fn ib_fn_reg(s:ints,src:ints,fc:int,fb:int,tp:int,tl:int) -> ints =
  let sl=ib_fn_slot(src,tp,tl),s1=ints_set(ib_s2(s,fb,tp,tl),fb+7,fc+2) in
  ib_st(sl>=0&&sl<4096 ? ints_set(s1,344000+sl,fc+1) : s1,2);
fn ib_eff_bit(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  l==4 ? (let c=ib_c(src,p+3) in a==1602290&&c==100 ? 2 : a==1603309&&c==112 ? 64 : a==1833328&&c==99 ? 7680 : 0) :
  l==5 ? (let t=ib_p2(src,p+3) in a==1735031&&t==13044 ? 4 : a==1832547&&t==13043 ? 8 : a==1848560&&t==6501 ? 512 : a==1831798&&t==13810 ? 1024 : a==1732855&&t==6772 ? 4096 : 0) :
  l==6 ? (let t=ib_p3(src,p+3) in a==1669231&&t==1913070 ? 1 : a==1636339&&t==1913579 ? 16 : a==1670245&&t==1669987 ? 2048 : 0) :
  l==10 ? (let t=ib_p3(src,p+3),u=ib_p3(src,p+6),c=ib_c(src,p+9) in
    a==1833061&&t==1570412&&u==1732855&&c==116 ? 32 :
    a==1735781&&t==1699828&&u==1931250&&c==112 ? 256 : 0) :
  l==13&&a==1832547&&ib_p3(src,p+3)==1570275&&ib_p3(src,p+6)==1913575&&ib_p3(src,p+9)==1799412&&ib_c(src,p+12)==101 ? 128 : 0;
fn ib_scan_eff(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==30 ? (tk==20 ? ib_st(s,31) : ib_fail(s)) :
  st==31 ? (tk==21 ? ib_st(s,0) : tk==1 ? (let b=ib_eff_bit(src,tp,tl) in b==0 ? ib_fail(s) : ib_st(ints_set(s,915010,arena_get_or_neg1(s,915010)|b),32)) : ib_fail(s)) :
  st==33 ? (tk==1 ? (let b=ib_eff_bit(src,tp,tl) in b==0 ? ib_fail(s) : ib_st(ints_set(s,915010,arena_get_or_neg1(s,915010)|b),32)) : ib_fail(s)) :
  tk==22 ? ib_st(s,33) : tk==21 ? ib_st(s,0) : ib_fail(s);
fn ib_scan_tok_go(s:ints,src:ints,ti:int,st:int,tk:int,tp:int,tl:int,fc:int,fb:int) -> ints =
  st>=40 ? ib_scan_enum(s,src,st,tk,tp,tl) :
  st>=30 ? ib_scan_eff(s,src,st,tk,tp,tl) :
  st>=20 ? ib_scan_rec(s,src,st,tk,tp,tl) :
  st==0 ? (tk==10&&fc<1024 ? ib_st(ib_set2(s,fb+2,0,fb+6,0),1) : tk>=50&&tk<=52 ? ib_st(ib_s4(s,915000,tk-49,arena_get_or_neg1(s,915001)+1,1,0),20) : tk==53 ? ib_st(s,30) : tk==54 ? ib_st(s,40) : tk==24 ? s : ib_fail(s)) :
  st==1 ? (tk==1 ? ib_fn_reg(s,src,fc,fb,tp,tl) : ib_fail(s)) :
  ib_scan_lo(s,src,ti,st,tk,tp,tl,fc,fb,arena_get_or_neg1(s,fb+2));

fn ib_scan_tok(s:ints,ti:int,src:ints) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s :
  let st=arena_get_or_neg1(s,20),fc=arena_get_or_neg1(s,5),fb=380000+48*fc,tk=ib_tk(s,ti,0) in
  st==9 ? ib_scan_st9_go(s,tk,ti,fb,fc,arena_get_or_neg1(s,21),arena_get_or_neg1(s,28)) :
  ib_scan_tok_go(s,src,ti,st,tk,ib_tk(s,ti,1),ib_tk(s,ti,2),fc,fb);
fn ib_find_fn_step(found:int,fi:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let fb=380000+48*fi,l=arena_get_or_neg1(s,23) in
  arena_get_or_neg1(s,fb+1)==l&&ib_eq(src,arena_get_or_neg1(s,fb),l,arena_get_or_neg1(s,22),l) ? fi : -1;
fn ib_fn_chk(s:ints,src:ints,c:int) -> int =
  c>=0&&c<arena_get_or_neg1(s,5)&&ib_eq(src,arena_get_or_neg1(s,380000+48*c),arena_get_or_neg1(s,380000+48*c+1),arena_get_or_neg1(s,22),arena_get_or_neg1(s,23)) ? c :
  iterate(ib_find_fn_step,arena_get_or_neg1(s,5),-1,s,src);
fn ib_find_fn_go(s:ints,src:ints) -> int =
  let sl=ib_fn_slot(src,arena_get_or_neg1(s,22),arena_get_or_neg1(s,23)) in
  sl>=0&&sl<4096 ? ib_fn_chk(s,src,arena_get_or_neg1(s,344000+sl)-1) : iterate(ib_find_fn_step,arena_get_or_neg1(s,5),-1,s,src);

fn ib_find_param_step(found:int,k:int,s:ints,src:ints,fi:int,p:int,l:int) -> int =
  found>=0 ? found :
  let bl=arena_get_or_neg1(s,ib_pf_at(fi,k,2)) in
  bl==l&&ib_eq(src,arena_get_or_neg1(s,ib_pf_at(fi,k,1)),bl,p,l) ? k : -1;
fn ib_find_param_go(s:ints,src:ints) -> int =
  let fi=arena_get_or_neg1(s,10),fb=380000+48*fi in
  iterate(ib_find_param_step,arena_get_or_neg1(s,fb+2),-1,s,src,fi,arena_get_or_neg1(s,22),arena_get_or_neg1(s,23));

fn ib_find_env_step(found:int,i:int,s:ints,src:ints,p:int,l:int,esp:int) -> int =
  found>=0 ? found :
  let eb=340000+3*(esp-1-i),bl=arena_get_or_neg1(s,eb+1) in
  bl==l&&ib_eq(src,arena_get_or_neg1(s,eb),bl,p,l) ? arena_get_or_neg1(s,eb+2) : -1;
fn ib_find_env_go(s:ints,src:ints) -> int =
  let esp=arena_get_or_neg1(s,16),r=iterate(ib_find_env_step,esp,-1,s,src,arena_get_or_neg1(s,22),arena_get_or_neg1(s,23),esp) in
  r>0 ? r : 0;

fn ib_queue_fn_go(s:ints,fi:int,fb:int,qc:int) -> ints =
  fi<0||fi>=arena_get_or_neg1(s,5) ? ib_fail(s) :
  arena_get_or_neg1(s,fb+6)==1 ? s :
  qc>=1024 ? ib_fail(s) :
  ints_set(ib_set2(s,fb+6,1,430000+qc,fi),6,qc+1);

fn ib_queue_fn(s:ints,fi:int) -> ints =
  ib_queue_fn_go(s,fi,380000+48*fi,arena_get_or_neg1(s,6));
fn ib_vpush(s:ints,r:int) -> ints =
  let sp=arena_get_or_neg1(s,14) in
  sp>=8192 ? ib_fail(s) : ib_set2(s,368000+sp,r,14,sp+1);

fn ib_opush(s:ints,tag:int,a1:int,a2:int,a3:int) -> ints =
  let sp=arena_get_or_neg1(s,15),at=335000+4*sp in
  sp>=1024 ? ib_fail(s) :
  ints_set(ib_s4(s,at,tag,a1,a2,a3),15,sp+1);

fn ib_s2(s:ints,o:int,a:int,b:int) -> ints = ints_set(ints_set(s,o,a),o+1,b);
fn ib_s3(s:ints,o:int,a:int,b:int,c:int) -> ints = ints_set(ib_s2(s,o,a,b),o+2,c);
fn ib_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ib_s2(ib_s2(s,o,a,b),o+2,c,d);
fn ib_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints = ints_set(ib_s4(s,o,a,b,c,d),o+4,e);

fn ib_row_alloc(s:ints,t:int,w1:int,w2:int,w3:int,w4:int) -> ints =
  let nr=arena_get_or_neg1(s,17),oc=arena_get_or_neg1(s,8) in
  arena_get_or_neg1(s,0)!=1||nr>=4096||oc+11>315000 ? ib_fail(s) :
  ib_vpush(ints_set(ib_set2(
    ib_s4(ib_s2(ib_s5(s,oc,t,w1,w2,w3,w4),oc+5,0,0),oc+7,0,0,0,0),
    17,nr+1,9,arena_get_or_neg1(s,9)+1),8,oc+11),nr+1);
fn ib_rap(s:ints,v:int,t:int,w1:int,w2:int) -> ints = (ib_row_alloc((ib_vp(s,v,2)),t,w1,w2,0,0));
fn ib_rapk(s:ints,v:int,k:int,t:int,w1:int,w2:int) -> ints = (ib_row_alloc((ib_vp(s,v,k)),t,w1,w2,0,0));
fn ib_rap3w(s:ints,v:int,t:int,w1:int,w2:int,w3:int) -> ints = ib_row_alloc(ib_vp(s,v,3),t,w1,w2,w3,0);
// Decimal literal -> 8 little-endian bytes at row+3..row+10 (native & and >>)
fn ib_dec_carry(s:ints,k:int,base:int) -> ints =
  let v=10*arena_get_or_neg1(s,base+k)+arena_get_or_neg1(s,24) in
  ib_set2(s,base+k,v&255,24,v>>8);

fn ib_dec_digit(s:ints,i:int,src:ints,start:int) -> ints =
  let d=ints_get(src,start+i,48)-48,base=arena_get_or_neg1(s,25) in
  iterate(ib_dec_carry,8,ints_set(s,24,d),base);

fn ib_emit_int_go(s:ints,src:ints,p:int,l:int,oc:int) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s : iterate(ib_dec_digit,l,ints_set(s,25,oc+3),src,p);


// Operator precedence & reduction


fn ib_reduce_go(s:ints,min_prec:int,osp:int,vsp:int,tag:int,a1:int,a2:int) -> ints =
  let b1=tag==1&&a2>=min_prec,b6=tag==6&&min_prec==0,bf=(tag==12||tag==13)&&min_prec==0,want=b1 ? 2 : tag==2||b6||bf ? 1 : 0 in
  want>0&&vsp<want ? ib_fail(s) :
  b1 ? ib_rap(ib_opop(s,osp),vsp,(a1>=36&&a1<=38 ? a1-33 : a1>=32&&a1<=35 ? a1-25 : a1>=30&&a1<=31 ? a1-19 : a1>=28&&a1<=29 ? 42-a1 : a1==40 ? 49 : a1==41 ? 52 : a1==42 ? 47 : a1==43 ? 48 : a1==44 ? 50 : a1==45 ? 51 : a1==46 ? 53 : 0),arena_get_or_neg1(s,368000+vsp-2),ib_vt(s,vsp)) :
  tag==2 ? (ib_row_alloc((ib_vpop(ib_opop(s,osp),vsp)),(a1==37 ? 6 : 15),(ib_vt(s,vsp)),0,0,0)) :
  b6 ? ib_row_alloc(ib_vpop(ib_opop(s,osp),vsp),16,a1,a2,ib_vt(s,vsp),0) :
  bf ? ib_emit_fld_set(ib_vpop(ib_opop(s,osp),vsp),a1,(tag==13 ? arena_get_or_neg1(s,335000+4*(osp-1)+3) : 0),a2,ib_vt(s,vsp)) :
  tag==8&&min_prec==0 ? ints_set(ib_opop(s,osp),16,a1) : s;

fn ib_can_reduce(s:ints,min_prec:int) -> int =
  let osp=arena_get_or_neg1(s,15),at=335000+4*(osp-1) in
  arena_get_or_neg1(s,0)==1&&osp>0&&((arena_get_or_neg1(s,at)==1&&arena_get_or_neg1(s,at+2)>=min_prec)||arena_get_or_neg1(s,at)==2||((arena_get_or_neg1(s,at)==6||arena_get_or_neg1(s,at)==8||arena_get_or_neg1(s,at)==12||arena_get_or_neg1(s,at)==13)&&min_prec==0)) ? 1 : 0;
fn ib_reduce_step(s:ints,k:int,min_prec:int) -> ints = (let osp=arena_get_or_neg1(s,15),at=335000+4*(osp-1) in
  arena_get_or_neg1(s,0)!=1||osp<=0 ? s :
  ib_reduce_go(s,min_prec,osp,arena_get_or_neg1(s,14),arena_get_or_neg1(s,at),arena_get_or_neg1(s,at+1),arena_get_or_neg1(s,at+2)));
fn ib_reduce_deep(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? iterate(ib_reduce_step,448,s,min_prec) : s;
fn ib_reduce_tail(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_deep(iterate(ib_reduce_step,60,s,min_prec),min_prec) : s;
fn ib_reduce_rest(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_tail(iterate(ib_reduce_step,3,s,min_prec),min_prec) : s;
fn ib_reduce(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_rest(ib_reduce_step(s,0,min_prec),min_prec) : s;

// Call emission on ')'
fn ib_copy_arg(s:ints,k:int,base:int,vbase:int) -> ints =
  ints_set(s,base+k,arena_get_or_neg1(s,vbase+k));

fn ib_emit_call_ext(s:ints,argc:int,oc:int,vb:int) -> ints =
  let nr=arena_get_or_neg1(s,17),oc2=oc+11 in
  arena_get_or_neg1(s,0)!=1||argc<=8 ? s :
  nr>=4096||oc2+11>315000 ? ib_fail(s) :
  iterate(ib_copy_arg,argc-8,
    ints_set(ib_set2(iterate(arena_zero_at,11,s,oc2),17,nr+1,9,arena_get_or_neg1(s,9)+1),8,oc2+11),
    oc2+1,vb+8);

fn ib_emit_call_go(s:ints,argc:int,oc:int,vb:int) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s :
  let c1=argc<=8 ? argc-1 : 7 in
  ib_emit_call_ext(iterate(ib_copy_arg,c1,s,oc+4,vb+1),argc,oc,vb);

fn ib_f255(s:ints,k:int,b:int) -> ints = ints_set(s,b+k,255);
fn ib_f255_go(s:ints,n:int,oc:int) -> ints = iterate(ib_f255,n,s,oc+3);
fn ib_f255_n(s:ints,n:int) -> ints = let oc=arena_get_or_neg1(s,8) in ib_f255_go((ib_row_alloc(s,2,0,0,0,0)),n,oc);

fn ib_rap2(s:ints,vsp:int,o1:int,a1:int,b1:int,o2:int,a2:int,b2:int) -> ints =
  ib_rap(ib_rap(s,vsp,o1,a1,b1),vsp,o2,a2,b2);
fn ib_r3p(s:ints,vsp:int,o1:int,a1:int,b1:int,o2:int,a2:int,b2:int) -> ints =
  ib_rapk(ib_rapk(s,vsp,3,o1,a1,b1),vsp,3,o2,a2,b2);
fn ib_u12v(s:ints,vsp:int,k:int,v:int) -> ints = ib_emit_u12(ints_set(s,14,vsp-k),v);

fn ib_emit_ck27(s:ints,a0:int,a1:int,a2:int,r0:int,vsp:int) -> ints =
  ib_rap3w(ib_r3p(ib_r3p(ib_r3p(ib_rap3w(ib_rap3w(ib_rapk(ib_u12v(ib_rapk(ib_u12v(ib_rapk(ib_u12v(ib_r3p(ib_f255_n(ib_vp(s,vsp,3),4),vsp,36,a0,r0,36,a1,r0),vsp,3,31),vsp,3,36,a2,r0+3),vsp,3,32),vsp,3,36,a2,r0+5),vsp,3,0),vsp,3,11,r0+6,r0+7),vsp,16,r0+8,r0+1,r0+2),vsp,16,r0+8,r0+2,r0+1),vsp,11,r0+4,r0+7,4,r0+5,r0+4),vsp,38,r0+9,r0+4,27,r0+10,r0+12),vsp,37,r0+13,r0+14,36,r0+15,r0),vsp,16,r0+11,r0+9,r0+16);


fn ib_ck21_s(s:ints,i:int,oc:int,vb:int) -> ints = ints_set(s,oc+5+i,arena_get_or_neg1(s,vb+3+i));
fn ib_emit_ck21(s:ints,vsp:int,vb:int,oc:int,argc:int) -> ints =
  let a1=argc>=1&&argc<=8?arena_get_or_neg1(s,vb):0,
      a2=argc>=2&&argc<=8?arena_get_or_neg1(s,vb+1):0,
      a3=argc>=3&&argc<=8?arena_get_or_neg1(s,vb+2):0,
      s0=ib_row_alloc(ints_set(s,14,vsp-argc),42,argc,a1,a2,a3) in
  argc>=4&&argc<=8 ? iterate(ib_ck21_s,argc-3,s0,oc,vb) : s0;
fn ib_ck18_go(s:ints,ck:int,vsp:int,a0:int,a1:int,rs:int) -> ints =
  ck==18 ? ib_rap(ib_rap2(s,vsp,37,a0,a1,36,a0,a1),vsp,4,rs,rs+1) :
  ck==20||ck==22||ck==24 ? ib_rap(ib_f255_n(ints_set(ib_rap(s,vsp,ck==20?3:ck==22?4:5,a0,a1),14,vsp-2),4),vsp,36,rs,rs+1) :
  ib_fail(s);
fn ib_emit_ck2568(s:ints,ck:int,a0:int,a1:int,r0:int,vsp:int) -> ints =
  ck>=25&&ck<=26 ? (ib_rap2(ib_rap2(ib_rap2(ib_u12v(ib_rap(ib_u12v(ib_rap(ib_f255_n(ib_vp(s,vsp,2),4),vsp,36,a0,r0),vsp,2,31),vsp,36,a1,r0+2),vsp,2,32),vsp,4,r0+4,r0+3,36,r0+5,r0+2),vsp,(ck==25?27:38),r0+1,r0+3,(ck==25?38:27),r0+1,r0+6),vsp,37,r0+7,r0+8,36,r0+9,r0)) :
  (ib_rap(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_u12v(ib_f255_n(ints_set(ib_f255_n(ib_vp(s,vsp,2),4),14,vsp-2),2),vsp,2,16),vsp,36,a0,r0+1,36,a0,r0),vsp,27,r0+4,r0+2,36,a1,r0+1),vsp,36,a1,r0,27,r0+7,r0+2),vsp,5,r0+3,r0+6,5,r0+3,r0+8),vsp,5,r0+5,r0+6,5,r0+5,r0+8),vsp,27,r0+9,r0+2,36,r0+10,r0+1),vsp,36,r0+11,r0+1,3,r0+13,r0+14),vsp,3,r0+16,r0+15,27,r0+17,r0+2),vsp,27,r0+10,r0+2,27,r0+11,r0+2),vsp,3,r0+12,r0+19,3,r0+21,r0+20),vsp,3,r0+22,r0+18));
fn ib_emit_call_mid_b(s:ints,ck:int,callee:int,argc:int,vsp:int,vb:int,oc:int,need:int) -> ints =
  need>0 ? (argc!=need ? ib_fail(s) : (ck==2&&arena_get_or_neg1(s,0)!=1 ? s :
  let a0=arena_get_or_neg1(s,vb) in
  ck==2||ck==10||ck==16 ? ib_row_alloc(ib_vp(s,vsp,1),ck==2?25:ck==10?44:31,a0,0,0,0) :
  ck==13||ck==29||(ck>=6&&ck<=9) ? (ib_row_alloc((ib_vp(s,vsp,2)),(ck==13?28:ck==29?43:ck==9?27:ck+30),a0,(arena_get_or_neg1(s,vb+1)),0,0)) :
  ck==14||ck==17||ck>=3&&ck<=4||ck==12 ? (ib_row_alloc(ib_vp(s,vsp,3),(ck==14?29:ck==17?32:ck==3?26:ck==12?45:23),a0,arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),0)) :
  ib_fail(s))) :
  ck==11 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ib_vp(ib_f255_n(ib_vp(s,vsp,2),8),vsp,2),45,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,17)+1,0)) :
  (ck>=18&&ck<=24 ? (ck==19||ck==23 ? (argc!=1 ? ib_fail(s) : (let r=arena_get_or_neg1(s,17)+1,s0=ib_rapk(ib_f255_n(ib_vpop(s,vsp),4),vsp,1,36,arena_get_or_neg1(s,vb),r) in
  ck==19 ? ib_rapk(s0,vsp,1,4,r,r+1) : s0)) :
  argc!=2 ? ib_fail(s) : ib_ck18_go(s,ck,vsp,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,17)+1)) :
  ck>=25&&ck<=26||ck==28 ? (argc!=2 ? ib_fail(s) : ib_emit_ck2568(s,ck,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,17)+1,vsp)) :
  ck==27 ? (argc!=3 ? ib_fail(s) : ib_emit_ck27(s,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),arena_get_or_neg1(s,17)+1,vsp)) :
  (ib_emit_call_go(ib_row_alloc(ib_vp(s,vsp,argc),ck==5 ? 61 : ck==30 ? 46 : 19,arena_get_or_neg1(s,380000+48*callee+7),argc,arena_get_or_neg1(s,vb),0),argc,oc,vb)));
fn ib_emit_cli(s:ints,ck:int,argc:int,vsp:int,vb:int) -> ints =
  let eff=arena_get_or_neg1(s,915010) in
  ck==31 ? (argc!=0 ? ib_fail(s) : ib_row_alloc(s,62,0,0,0,0)) :
  ck==32 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),63,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),0,0)) :
  ck==38 ? (argc!=1 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),69,arena_get_or_neg1(s,vb),0,0,0)) :
  ck==33 ? (argc!=1||(eff&256)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),64,arena_get_or_neg1(s,vb),0,0,0)) :
  ck==34 ? (argc!=1||(eff&8)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),65,arena_get_or_neg1(s,vb),0,0,0)) :
  ck==35 ? (argc!=3||(eff&2)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),66,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),0)) :
  ck==36 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),67,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),0)) :
  ck==37 ? (argc!=4||(eff&1)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),68,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),arena_get_or_neg1(s,vb+3))) :
  ck==39 ? (argc!=2||(eff&512)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),70,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),0,0)) :
  ck==40 ? (argc!=0||(eff&1024)==0 ? ib_fail(s) : ib_row_alloc(s,71,0,0,0,0)) :
  ck==41 ? (argc!=3||(eff&2048)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),72,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),0)) :
  ck==42 ? (argc!=4||(eff&4096)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),73,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),arena_get_or_neg1(s,vb+2),arena_get_or_neg1(s,vb+3))) :
  ck==43 ? (argc!=2||(eff&128)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),74,arena_get_or_neg1(s,vb),arena_get_or_neg1(s,vb+1),0,0)) :
  ib_fail(s);
fn ib_emit_call(s:ints,ck:int,callee:int,argc:int) -> ints =
  let vsp=arena_get_or_neg1(s,14) in
  ck>=31&&ck<=43 ? (vsp<argc ? ib_fail(s) : ib_emit_cli(s,ck,argc,vsp,368000+vsp-argc)) :
  vsp<argc||argc<1 ? ib_fail(s) :
  ck==15 ? (ib_row_alloc((ib_vp(s,vsp,argc)),30,argc-1,0,0,0)) :
  let vb=368000+vsp-argc,oc=arena_get_or_neg1(s,8) in
  ck==21 ? ib_emit_ck21(s,vsp,vb,oc,argc) :
  argc>18 ? ib_fail(s) :
  (ib_emit_call_mid_b(s,ck,callee,argc,vsp,vb,oc,ck==2||ck==10||ck==16 ? 1 : ck==13||ck==29||(ck>=6&&ck<=9) ? 2 : ck>=3&&ck<=4||ck==12||ck==14||ck==17 ? 3 : 0));

fn ib_emit_u12(s:ints,v:int) -> ints =
  let oc=arena_get_or_neg1(s,8) in
  ib_s2((ib_row_alloc(s,2,0,0,0,0)),oc+3,v&255,v>>8);

fn ib_ints_is_zero(s:ints,r:int) -> bool =
  let o=arena_get_or_neg1(s,8)-11 in
  r==arena_get_or_neg1(s,17)&&arena_get_or_neg1(s,o)==2&&
  (arena_get_or_neg1(s,o+3)|arena_get_or_neg1(s,o+4)|arena_get_or_neg1(s,o+5)|arena_get_or_neg1(s,o+6)|arena_get_or_neg1(s,o+7)|arena_get_or_neg1(s,o+8)|arena_get_or_neg1(s,o+9)|arena_get_or_neg1(s,o+10))==0;

fn ib_ints_close(s:ints,base:int,nm:int,nnz:int,ti:int) -> ints =
  let osp=arena_get_or_neg1(s,15),vsp=arena_get_or_neg1(s,14) in
  vsp>=1024 ? ib_fail(s) :
  ib_adv(ib_vpush(ib_opop(ints_set(ib_s2(s,base-2,nm,nnz),27,base+2*nnz),osp),0),ti+1,1);

fn ib_isave_s1(s0:ints,z:bool,base:int,nz:int,m:int,r:int) -> ints = z ? s0 : ib_s2(s0,base+2*nz,m,r);
fn ib_ints_save_go(s:ints,at:int,base:int,m:int,nz:int,r:int,close:int,ti:int,z:bool,nnz:int,nm:int,vsp:int) -> ints =
 !z&&base+2*nz+2>=332000 ? ib_fail(s) :
 close==0 ? ib_adv(ib_s2(ib_isave_s1(ib_vpop(s,vsp),z,base,nz,m,r),at+2,nm,nnz),ti+1,0) :
 ib_ints_close(ib_isave_s1(ib_vpop(s,vsp),z,base,nz,m,r),base,nm,nnz,ti);

fn ib_ints_save(s:ints,at:int,base:int,m:int,nz:int,r:int,close:int,ti:int) -> ints =
 let z=ib_ints_is_zero(s,r) in
 ib_ints_save_go(s,at,base,m,nz,r,close,ti,z,z?nz:nz+1,m+1,arena_get_or_neg1(s,14));
fn ib_vpop1(s:ints) -> ints = ints_set(s,14,arena_get_or_neg1(s,14)-1);

fn ib_ints_emit_step(s:ints,j:int,base:int,idx:int) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s :
  let vsp=arena_get_or_neg1(s,14),acc=ib_vt(s,vsp),
      k=arena_get_or_neg1(s,base+2*j),rv=arena_get_or_neg1(s,base+2*j+1),rk=arena_get_or_neg1(s,17)+1 in
  ib_row_alloc(ib_vpop1(ib_row_alloc(ib_vpop1(ib_emit_u12(ib_vpop(s,vsp),k)),11,idx,rk,0,0)),16,rk+1,rv,acc,0);

fn ib_ints_finish_bounds(s:ints,idx:int,def:int,m:int,acc:int) -> ints =
  let r0=arena_get_or_neg1(s,17)+1 in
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
  let vsp=arena_get_or_neg1(s,14),acc=ib_vt(s,vsp) in
  ib_ints_finish_bounds(ib_vpop(s,vsp),idx,def,m,acc);


fn ib_ints_finish_go(s:ints,base:int,idx:int,def:int,m:int,nz:int) -> ints =
  ib_ints_finish_go_after(iterate(ib_ints_emit_step,nz,ib_emit_u12(s,0),base,idx),idx,def,m);

fn ib_ints_finish_get(s:ints,base:int,m:int,nz:int) -> ints =
  let vsp=arena_get_or_neg1(s,14) in
  vsp<3 ? ib_fail(s) :
  let idx=arena_get_or_neg1(s,368000+vsp-2),def=ib_vt(s,vsp),s0=ib_vp(s,vsp,3) in
  m==0 ? ib_vpush(s0,def) : ib_ints_finish_go(s0,base,idx,def,m,nz);

// Expression parser steps (prefix & infix)
fn ib_parse_iter(s:ints,src:ints,ti:int,ck:int) -> ints =
  let sfi=ib_find_fn_go(s,src) in
  sfi<0 ? ib_fail(s) : ib_adv(ib_opush(ib_queue_fn(s,sfi),4,ck,sfi,0),ti+4,0);



fn ib_parse_ident_go(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let nextk=ti+1<arena_get_or_neg1(s,12) ? ib_tk(s,ti+1,0) : 0,
      ei0=nextk==60 ? ib_find_enum(s,src,tp,tl) : -1 in
  ei0>=0 ? (ti+2>=arena_get_or_neg1(s,12)||ib_tk(s,ti+2,0)!=1 ? ib_fail(s) :
    let vi=ib_find_var(s,src,ei0,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)) in
    vi<0 ? ib_fail(s) : ib_adv(ib_emit_c64(s,arena_get_or_neg1(s,915200+4*vi+3)),ti+3,1)) :
  nextk==20 ? (let ck=ib_builtin(src,tp,tl) in
  ck==5||ck==30 ? (
    ti+3>=arena_get_or_neg1(s,12)||ib_tk(s,ti+2,0)!=1||ib_tk(s,ti+3,0)!=22 ? ib_fail(s) :
    ib_parse_iter(ib_s2(s,22,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)),src,ti,ck)
  ) :
  ck>=2 ? ib_adv(ib_opush(s,4,ck,0,0),ti+2,0) :
  let cfi=ib_find_fn_go(s,src) in
  cfi<0 ? ib_fail(s) : ib_adv(ib_opush(ib_queue_fn(s,cfi),4,1,cfi,0),ti+2,0)) : (let er=ib_find_env_go(s,src) in
  er>0 ? ib_adv(ib_vpush(s,er),ti+1,1) :
  let osp=arena_get_or_neg1(s,15),at=335000+4*(osp-1) in
  osp>0&&arena_get_or_neg1(s,at)==4&&arena_get_or_neg1(s,at+1)==15&&arena_get_or_neg1(s,at+3)==0&&(tl==4&&ib_p3(src,tp)==1979124&&ib_c(src,tp+3)==116) ?
    ib_adv((ib_row_alloc(s,41,5,0,0,0)),ti+1,1) :
  let pi=ib_find_param_go(s,src),pr=pi>=0 ? arena_get_or_neg1(s,30+pi) : 0 in
  pi<0 ? ib_fail(s) :
  pr>0 ? ib_adv(ib_vpush(s,pr),ti+1,1) :
  ib_adv(ints_set(ib_row_alloc(s,1,pi,0,0,arena_get_or_neg1(s,ib_pf_at(arena_get_or_neg1(s,10),pi,0))),30+pi,arena_get_or_neg1(s,17)+1),ti+1,1));
fn ib_unesc_byte(c:int) -> int =
  c==110 ? 10 : c==114 ? 13 : c==116 ? 9 : c==48 ? 0 : c;

fn ib_copy_lit_step(s:ints,k:int,src:ints,sp:int,dp:int) -> ints =
  let c=ints_get(src,sp+k,0), esc=arena_get_or_neg1(s,25), ol=arena_get_or_neg1(s,24) in
  esc==1 ? ib_set2(ints_set(s,dp+ol,ib_unesc_byte(c)),24,ol+1,25,0) :
  c==92 ? ints_set(s,25,1) :
  ib_set2(s,dp+ol,c,24,ol+1);

fn ib_emit_text(s:ints,src:ints,tp:int,tl:int) -> ints =
  let raw_len=tl>=2 ? tl-2 : 0, lcur=arena_get_or_neg1(s,917503) in
  lcur<0||lcur+raw_len>131072 ? ib_fail(s) :
  let s1=iterate(ib_copy_lit_step,raw_len,ib_set2(s,24,0,25,0),src,tp+1,917504+lcur),
      olen=arena_get_or_neg1(s1,24) in
  ib_row_alloc(ints_set(s1,917503,lcur+olen),40,lcur,olen,0,0);

fn ib_pfx_17_go(s:ints,ti:int,osp:int,at:int,base:int) -> ints =
  ti+1>=arena_get_or_neg1(s,12)||ib_tk(s,ti+1,0)!=20 ? ib_fail(s) :
  osp>0&&arena_get_or_neg1(s,at)==4&&arena_get_or_neg1(s,at+1)==3&&arena_get_or_neg1(s,at+3)==0&&base+4<332000 ?
    ib_adv(ib_opush(ib_s4(s,at,9,base,0,0),10,base,0,0),ti+2,0) :
  ib_adv(ib_opush(s,4,21,0,0),ti+2,0);

fn ib_pfx_21_go(s:ints,ti:int,osp:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  tag==10&&a2==0&&a3==0 ? ib_adv((osp>=2&&arena_get_or_neg1(s,335000+4*(osp-2))==9 ? ib_vpush(ib_opop(ib_s2(s,a1-2,0,0),osp),0) : (ib_row_alloc((ib_opop(ib_s2(s,a1-2,0,0),osp)),42,0,0,0,0))),ti+1,1) :
  tag==4&&a1==21&&a3==0 ? ib_adv((ib_row_alloc((ib_opop(s,osp)),42,0,0,0,0)),ti+1,1) :
  tag==4&&a1==31&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),31,0,0),ti+1,1) :
  tag==4&&a1==40&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),40,0,0),ti+1,1) :
  tag==4&&a1==1&&a3==0&&arena_get_or_neg1(s,380000+48*a2+2)==0 ?
    ib_adv(ib_emit_call((ib_row_alloc((ib_opop(s,osp)),2,0,0,0,0)),1,a2,1),ti+1,1) : ib_fail(s);

fn ib_pfx_21_b(s:ints,ti:int,osp:int,at:int) -> ints =
  osp>0 ? ib_pfx_21_go(s,ti,osp,arena_get_or_neg1(s,at),arena_get_or_neg1(s,at+1),arena_get_or_neg1(s,at+2),arena_get_or_neg1(s,at+3)) : ib_pfx_21_go(s,ti,0,0,0,0,0);

fn ib_parse_pfx_go(s:ints,src:ints,ti:int,tk:int,tp:int,tl:int) -> ints =
  tk>=2&&tk<=3||tk>=13&&tk<=14 ? ib_adv(tk==2?(let oc=arena_get_or_neg1(s,8) in
  ib_emit_int_go((ib_row_alloc(s,2,0,0,0,0)),src,tp,tl,oc)):tk==3?ib_emit_text(s,src,tp,tl):(ib_row_alloc(s,(31-tk),0,0,0,0)),ti+1,1) :
  tk==1 ? (ib_parse_ident_go(ib_s2(s,22,tp,tl),src,ti,tp,tl)) :
  tk==20||tk==37||tk==39||tk==11 ? (tk==11 ? (ti+2>=arena_get_or_neg1(s,12)||ib_tk(s,ti+1,0)!=1||ib_tk(s,ti+2,0)!=26 ? ib_fail(s) : ib_adv(ib_opush(s,7,arena_get_or_neg1(s,16),ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)),ti+3,0)) :
  ib_adv(ib_opush(s,tk==20?3:2,tk==20?0:tk,tk==20?0:70,0),ti+1,0)) :
  tk==17 ? (let osp=arena_get_or_neg1(s,15) in
  ib_pfx_17_go(s,ti,osp,335000+4*(osp-1),arena_get_or_neg1(s,27)+2)) :
  tk==55 ? ib_adv(ib_opush(s,15,0,0,0),ti+1,0) :
  tk==21 ? (let sp=arena_get_or_neg1(s,15) in ib_pfx_21_b(s,ti,sp,335000+4*(sp-1))) : ib_fail(s);

fn ib_env_push(s:ints,p:int,l:int,r:int) -> ints =
  let esp=arena_get_or_neg1(s,16),at=340000+3*esp in
  esp>=512 ? ib_fail(s) : ints_set(ib_s3(s,at,p,l,r),16,esp+1);

fn ib_ep_vpop(s:ints,vsp:int,a2:int,a3:int) -> ints =
  ib_env_push(ib_vpop(s,vsp),a2,a3,ib_vt(s,vsp));

fn ib_infix_dot(s:ints,src:ints,ti:int) -> ints =
  let vsp=arena_get_or_neg1(s,14) in
  vsp<1||ti+1>=arena_get_or_neg1(s,12)||ib_tk(s,ti+1,0)!=1 ? ib_fail(s) :
  let fi=ib_find_fld(s,src,ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)) in
  fi<0 ? ib_fail(s) :
  let base=ib_vt(s,vsp),s0=ib_vpop(s,vsp) in
  ti+2<arena_get_or_neg1(s,12)&&ib_tk(s,ti+2,0)==26 ? ib_adv(ib_opush(s0,12,base,fi,0),ti+3,0) :
  ib_adv(ib_emit_fld_get(s0,base,0,fi),ti+2,1);
fn ib_infix_lbr(s:ints,ti:int) -> ints =
  let vsp=arena_get_or_neg1(s,14) in
  vsp<1 ? ib_fail(s) : ib_adv(ib_opush(ib_vpop(s,vsp),11,ib_vt(s,vsp),0,0),ti+1,0);
fn ib_delim_rbr(s:ints,src:ints,ti:int,osp:int,vsp:int,a1:int) -> ints =
  vsp<1||ti+2>=arena_get_or_neg1(s,12)||ib_tk(s,ti+1,0)!=60||ib_tk(s,ti+2,0)!=1 ? ib_fail(s) :
  let fi=ib_find_fld(s,src,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)) in
  fi<0 ? ib_fail(s) :
  let idx=ib_vt(s,vsp),s0=ib_vpop(ib_opop(s,osp),vsp) in
  ti+3<arena_get_or_neg1(s,12)&&ib_tk(s,ti+3,0)==26 ? ib_adv(ib_opush(s0,13,a1,fi,idx),ti+4,0) :
  ib_adv(ib_emit_fld_get(s0,a1,idx,fi),ti+3,1);
fn ib_delim_hi(s:ints,src:ints,ti:int,tk:int,osp:int,vsp:int,at:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s :
  tk==61&&tag==15 ? (let md=arena_get_or_neg1(s,915017),asp=arena_get_or_neg1(s,915018) in
    vsp<1||md>=16 ? ib_fail(s) :
    ib_match_pat(ints_set(ib_s4(ib_s4(ib_vpop(ib_opop(s,osp),vsp),916300+8*md,ib_vt(s,vsp),-1,0,0),916300+8*md+4,asp,0,0,0),915017,md+1),src,ti+1)) :
  (tk==22||tk==62)&&tag==14 ? ib_match_arm_end(s,src,ti,tk,osp,vsp) :
  tk==64&&tag==11 ? ib_delim_rbr(s,src,ti,osp,vsp,a1) :
  tk>=21&&tk<=22&&tag==10&&vsp>=1 ? ib_ints_save(s,at,a1,a2,a3,ib_vt(s,vsp),tk==21?1:0,ti) :
  tk==23 ? (tag!=5||vsp<1 ? ib_fail(s) : ib_adv(ib_vpop(ib_set2(s,at,6,at+2,ib_vt(s,vsp)),vsp),ti+1,0)) :
  (tk==22 ? (
    tag==4||tag==9 ? ib_adv(ints_set(s,at+3,a3+1),ti+1,0) :
    tag==7&&vsp>=1&&ti+2<arena_get_or_neg1(s,12)&&ib_tk(s,ti+1,0)==1&&ib_tk(s,ti+2,0)==26 ?
      (let s1=ib_ep_vpop(s,vsp,a2,a3) in ib_adv(ib_s2(s1,at+2,ib_tk(s1,ti+1,1),ib_tk(s1,ti+1,2)),ti+3,0)) : ib_fail(s)
  ) :
  tk==12 ? (tag!=7||vsp<1 ? ib_fail(s) : ib_adv(ints_set(ib_ep_vpop(s,vsp,a2,a3),at,8),ti+1,0)) :
  (tk==21 ? (
    tag>=3&&tag<=4 || (tag==9&&a3==2) ?
      (let s0=ib_opop(s,osp) in ib_adv(tag==3?s0:tag==4?ib_emit_call(s0,a1,a2,a3+1):ib_ints_finish_get(s0,a1,arena_get_or_neg1(s,a1-2),arena_get_or_neg1(s,a1-1)),ti+1,1)) :
    ib_fail(s)
  ) :
  tk==24 ? (osp!=0||vsp!=1 ? ib_fail(s) : ints_set(s,11,ti+1)) : ib_fail(s)));

fn ib_parse_delim_b(s:ints,src:ints,ti:int,tk:int,osp:int,vsp:int,at:int) -> ints =
  osp>0 ? ib_delim_hi(s,src,ti,tk,osp,vsp,at,arena_get_or_neg1(s,at),arena_get_or_neg1(s,at+1),arena_get_or_neg1(s,at+2),arena_get_or_neg1(s,at+3)) : ib_delim_hi(s,src,ti,tk,0,vsp,at,0,0,0,0);
fn ib_parse_delim_go(s:ints,src:ints,ti:int,tk:int) -> ints =
  let sp=arena_get_or_neg1(s,15) in ib_parse_delim_b(s,src,ti,tk,sp,arena_get_or_neg1(s,14),335000+4*(sp-1));
fn ib_parse_qmark(s:ints,ti:int) -> ints =
  let vsp=arena_get_or_neg1(s,14) in
  vsp<1 ? ib_fail(s) :
  ib_adv(ib_opush(ib_vpop(s,vsp),5,ib_vt(s,vsp),0,0),ti+1,0);

fn ib_parse_infix(s:ints,src:ints,ti:int) -> ints =
  let tk=ib_tk(s,ti,0),pr=(tk>=28&&tk<=38 ? (tk>=36 ? (tk==38?60:50) : tk>=32 ? 40 : tk>=30 ? 30 : 10*(tk-27)) : tk==44 ? 22 : tk==45 ? 23 : tk==40 ? 25 : tk==41||tk==46 ? 45 : tk>=42&&tk<=43 ? 60 : 0) in
  tk==60 ? ib_infix_dot(ib_reduce(s,70),src,ti) :
  tk==63 ? ib_infix_lbr(ib_reduce(s,70),ti) :
  pr>0 ? ib_adv(ib_opush(ib_reduce(s,pr),1,tk,pr,0),ti+1,0) :
  tk==27 ? ib_parse_qmark(ib_reduce(s,10),ti) :
  ib_parse_delim_go(ib_reduce(s,0),src,ti,tk);

fn ib_parse_step(s:ints,k:int,src:ints) -> ints =
  let ti=arena_get_or_neg1(s,11),ed=arena_get_or_neg1(s,12) in
  arena_get_or_neg1(s,0)!=1||ti>ed ? s :
  arena_get_or_neg1(s,13)==0 ? (ib_parse_pfx_go(s,src,ti,ib_tk(s,ti,0),ib_tk(s,ti,1),ib_tk(s,ti,2))) : ib_parse_infix(s,src,ti);

// Compile one queued function into 61423 format
fn ib_write_ptypes(s:ints,k:int,hdr:int) -> ints =
  let t=arena_get_or_neg1(s,ib_pf_at(arena_get_or_neg1(s,10),k,0)),off=k%6,
      idx=hdr+9+off,v=k<6 ? t : arena_get_or_neg1(s,idx)+(k<12 ? 8 : k<18 ? 64 : 512)*t in
  ib_set2(s,30+k,0,idx,v);

fn ib_compile_fn_done(s:ints,hdr:int) -> ints =
  let n=arena_get_or_neg1(s,17) in
  arena_get_or_neg1(s,0)!=1||n<1||arena_get_or_neg1(s,14)!=1 ? ib_fail(s) :
  ib_s2(s,hdr+5,n,arena_get_or_neg1(s,368000));

fn ib_cfn_s1(s0:ints,hdr:int,ar:int,fi:int) -> ints =
  ar==0 ? ints_set(s0,hdr+9,1) : iterate(ib_write_ptypes,ar,ints_set(s0,10,fi),hdr);
fn ib_compile_fn_run(s:ints,src:ints,fi:int,fb:int,hdr:int,ar:int,b0:int,b1:int) -> ints =
  let ear=ar==0 ? 1 : ar in
  ib_compile_fn_done(
    iterate(ib_parse_step,b1-b0+1,
      ib_set2(ib_s5(ib_s4(ib_cfn_s1(ib_s2(ib_s5(s,hdr,arena_get_or_neg1(s,fb+7),0,0,2,hdr-2048+15),hdr+7,ear,arena_get_or_neg1(s,fb+3)),hdr,ar,fi),10,fi,b0,b1,0),13,0,0,0,0,0),8,hdr+15,27,329000),
      src),
    hdr);

fn ib_compile_fn(s:ints,q:int,src:ints) -> ints =
  arena_get_or_neg1(s,0)!=1||q>=arena_get_or_neg1(s,6) ? s :
  let fi=arena_get_or_neg1(s,430000+q),fb=380000+48*fi,hdr=arena_get_or_neg1(s,8),ar=arena_get_or_neg1(s,fb+2),
      b0=arena_get_or_neg1(s,fb+4),b1=arena_get_or_neg1(s,fb+5) in
  hdr+15>315000||ar<0||ar>20||b0<=0||b1<b0 ? ib_fail(s) :
  ib_compile_fn_run(s,src,fi,fb,hdr,ar,b0,b1);
fn ib_copy_pool_out(s:ints,k:int,oc:int) -> ints =
  ints_set(s,oc+k,arena_get_or_neg1(s,917504+k));

fn ib_finish(s:ints) -> ints =
  arena_get_or_neg1(s,0)!=1 ? s :
  let qc=arena_get_or_neg1(s,6),tr=arena_get_or_neg1(s,9),oc=arena_get_or_neg1(s,8),ln=oc-2048,
      pl=arena_get_or_neg1(s,917503),tot=ln+pl,
      tfi=arena_get_or_neg1(s,21),esym=arena_get_or_neg1(s,380000+48*tfi+7) in
  qc<1||tr<1||tr>28200||pl<0||pl>131072||8+15*qc+11*tr!=ln||oc+pl>340000 ? ib_fail(s) :
  let s1=iterate(ib_copy_pool_out,pl,s,oc) in
  ints_set(ib_s4(ib_s4(s1,2048,61423,1+(arena_get_or_neg1(s,915010)<<8),qc,tr),2052,esym,tot,arena_get_or_neg1(s,5)+2,pl),1,tot);

fn ib_build_after_scan(s:ints,src:ints,ordinal:int) -> ints =
  let fc=arena_get_or_neg1(s,5),tfi=ordinal<0 ? fc-1 : ordinal in
  arena_get_or_neg1(s,0)!=1||arena_get_or_neg1(s,20)!=0||fc<1||tfi<0||tfi>=fc ? ib_fail(s) :
  ib_finish(iterate(ib_compile_fn,1024,ib_queue_fn(ib_set2(ib_set2(s,6,0,8,2056),9,0,21,tfi),tfi),src));

fn ib_after_lex(s:ints,src:ints,ordinal:int) -> ints =
  ib_build_after_scan(iterate(ib_scan_tok,arena_get_or_neg1(s,2),s,src),src,ordinal);

fn ib_lex_finish(s0:ints,src:ints,n:int,ordinal:int) -> ints =
  ib_after_lex((arena_get_or_neg1(s0,0)!=1 ? s0 : ib_lex_end_go(s0,src,n,arena_get_or_neg1(s0,4),arena_get_or_neg1(s0,19))),src,ordinal);

fn gs_source_inventory_build(s:ints,src:ints,n:int,ordinal:int) -> ints =
  ints_len(s)!=1048576||n<1||n>ints_len(src)||n>262144 ? ints_set(s,0,0) :
  ib_lex_finish(iterate(ib_lex_byte,n,ib_set2(ib_set2(ib_set2(ib_set2(ib_st(ib_set2(ib_set2(s,0,1,2,0),4,0,5,0),0),29,0,915001,0),915010,0,917503,0),915011,0,915012,0),915017,0,915018,0),src),src,n,ordinal);
