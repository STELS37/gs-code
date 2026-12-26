fn ib_emit_call_go(s:ints,argc:int,oc:int,vb:int) -> ints =
  ib_g(s,0)!=1 ? s :
  let c1=argc<=8 ? argc-1 : 7 in
  ib_emit_call_ext(iterate(ib_copy_arg,c1,s,oc+4,vb+1),argc,oc,vb);

fn ib_f255(s:ints,k:int,b:int) -> ints = ints_set(s,b+k,255);
fn ib_f255_go(s:ints,n:int,oc:int) -> ints = iterate(ib_f255,n,s,oc+3);
fn ib_f255_n(s:ints,n:int) -> ints = let oc=ib_g(s,8) in ib_f255_go((ib_row_alloc(s,2,0,0,0,0)),n,oc);

fn ib_rap2(s:ints,vsp:int,o1:int,a1:int,b1:int,o2:int,a2:int,b2:int) -> ints =
  ib_rap(ib_rap(s,vsp,o1,a1,b1),vsp,o2,a2,b2);
fn ib_r3p(s:ints,vsp:int,o1:int,a1:int,b1:int,o2:int,a2:int,b2:int) -> ints =
  ib_rapk(ib_rapk(s,vsp,3,o1,a1,b1),vsp,3,o2,a2,b2);
fn ib_u12v(s:ints,vsp:int,k:int,v:int) -> ints = ib_emit_u12(ints_set(s,14,vsp-k),v);

fn ib_emit_ck27(s:ints,a0:int,a1:int,a2:int,r0:int,vsp:int) -> ints =
  ib_rap3w(ib_r3p(ib_r3p(ib_r3p(ib_rap3w(ib_rap3w(ib_rapk(ib_u12v(ib_rapk(ib_u12v(ib_rapk(ib_u12v(ib_r3p(ib_f255_n(ib_vp(s,vsp,3),4),vsp,36,a0,r0,36,a1,r0),vsp,3,31),vsp,3,36,a2,r0+3),vsp,3,32),vsp,3,36,a2,r0+5),vsp,3,0),vsp,3,11,r0+6,r0+7),vsp,16,r0+8,r0+1,r0+2),vsp,16,r0+8,r0+2,r0+1),vsp,11,r0+4,r0+7,4,r0+5,r0+4),vsp,38,r0+9,r0+4,27,r0+10,r0+12),vsp,37,r0+13,r0+14,36,r0+15,r0),vsp,16,r0+11,r0+9,r0+16);


fn ib_ck21_s(s:ints,i:int,oc:int,vb:int) -> ints = ints_set(s,oc+5+i,ib_g(s,vb+3+i));
fn ib_emit_ck21(s:ints,vsp:int,vb:int,oc:int,argc:int) -> ints =
  let a1=argc>=1&&argc<=8?ib_g(s,vb):0,
      a2=argc>=2&&argc<=8?ib_g(s,vb+1):0,
      a3=argc>=3&&argc<=8?ib_g(s,vb+2):0,
      s0=ib_row_alloc(ints_set(s,14,vsp-argc),42,argc,a1,a2,a3) in
  argc>=4&&argc<=8 ? iterate(ib_ck21_s,argc-3,s0,oc,vb) : s0;
fn ib_ck18_go(s:ints,ck:int,vsp:int,a0:int,a1:int,rs:int) -> ints =
  ck==18 ? ib_rap(ib_rap2(s,vsp,37,a0,a1,36,a0,a1),vsp,4,rs,rs+1) :
  ck==20||ck==22||ck==24 ? ib_rap(ib_f255_n(ints_set(ib_rap(s,vsp,ck==20?3:ck==22?4:5,a0,a1),14,vsp-2),4),vsp,36,rs,rs+1) :
  ib_fail(s);
fn ib_emit_ck2568(s:ints,ck:int,a0:int,a1:int,r0:int,vsp:int) -> ints =
  ck>=25&&ck<=26 ? (ib_rap2(ib_rap2(ib_rap2(ib_u12v(ib_rap(ib_u12v(ib_rap(ib_f255_n(ib_vp(s,vsp,2),4),vsp,36,a0,r0),vsp,2,31),vsp,36,a1,r0+2),vsp,2,32),vsp,4,r0+4,r0+3,36,r0+5,r0+2),vsp,(ck==25?27:38),r0+1,r0+3,(ck==25?38:27),r0+1,r0+6),vsp,37,r0+7,r0+8,36,r0+9,r0)) :
  (ib_rap(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_rap2(ib_u12v(ib_f255_n(ints_set(ib_f255_n(ib_vp(s,vsp,2),4),14,vsp-2),2),vsp,2,16),vsp,36,a0,r0+1,36,a0,r0),vsp,27,r0+4,r0+2,36,a1,r0+1),vsp,36,a1,r0,27,r0+7,r0+2),vsp,5,r0+3,r0+6,5,r0+3,r0+8),vsp,5,r0+5,r0+6,5,r0+5,r0+8),vsp,27,r0+9,r0+2,36,r0+10,r0+1),vsp,36,r0+11,r0+1,3,r0+13,r0+14),vsp,3,r0+16,r0+15,27,r0+17,r0+2),vsp,27,r0+10,r0+2,27,r0+11,r0+2),vsp,3,r0+12,r0+19,3,r0+21,r0+20),vsp,3,r0+22,r0+18));

// Interprocedural effect-flag propagation (t==19 / iterate step_fn).
// FN_EFF[fi] lives at s[352256+fi] (fi in 0..1023), changed flag at s[353280].
fn ib_find_fn_at_step(found:int,fi:int,s:ints,src:ints,tp:int,tl:int) -> int =
  found>=0 ? found :
  let fb=380000+48*fi in
  ib_g(s,fb+1)==tl&&ib_eq(src,ib_g(s,fb),tl,tp,tl) ? fi : -1;
fn ib_find_fn_at(s:ints,src:ints,tp:int,tl:int) -> int =
  let sl=ib_fn_slot(src,tp,tl), c=sl>=0&&sl<4096 ? ib_g(s,344000+sl)-1 : -1 in
  c>=0&&c<ib_g(s,5)&&ib_eq(src,ib_g(s,380000+48*c),ib_g(s,380000+48*c+1),tp,tl) ? c :
  iterate(ib_find_fn_at_step,ib_g(s,5),-1,s,src,tp,tl);
fn ib_eff_direct_tok(acc:int,k:int,s:ints,src:ints,b0:int) -> int =
  acc!=0 ? 1 :
  let ti=b0+k, tk=ib_tk(s,ti,0) in
  tk==1 && ti+1<ib_g(s,2) && ib_tk(s,ti+1,0)==20 ?
    (let ck=ib_builtin(src,ib_tk(s,ti,1),ib_tk(s,ti,2)) in ck>=31&&ck<=120 ? 1 : 0) : 0;
fn ib_eff_init_fn(s:ints,fi:int,src:ints) -> ints =
  let fb=380000+48*fi, b0=ib_g(s,fb+4), b1=ib_g(s,fb+5),
      ef=(b0>0&&b1>=b0) ? iterate(ib_eff_direct_tok,b1-b0+1,0,s,src,b0) : 0 in
  ints_set(s,352256+fi,ef);
fn ib_eff_prop_tok(acc:int,k:int,s:ints,src:ints,b0:int) -> int =
  acc!=0 ? 1 :
  let ti=b0+k, tk=ib_tk(s,ti,0) in
  tk==1 && ti+1<ib_g(s,2) && ib_tk(s,ti+1,0)==20 ?
    (let tp=ib_tk(s,ti,1), tl=ib_tk(s,ti,2), ck=ib_builtin(src,tp,tl) in
     ck==5||ck==30 ? (ti+2<ib_g(s,2)&&ib_tk(s,ti+2,0)==1 ? (let cfi=ib_find_fn_at(s,src,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)) in cfi>=0&&ib_g(s,352256+cfi)!=0 ? 1 : 0) : 0) :
     ck>=2 ? 0 :
     let cfi=ib_find_fn_at(s,src,tp,tl) in
     cfi>=0 && ib_g(s,352256+cfi)!=0 ? 1 : 0) : 0;
fn ib_eff_prop_fn(s:ints,fi:int,src:ints) -> ints =
  ib_g(s,352256+fi)!=0 ? s :
  let fb=380000+48*fi, b0=ib_g(s,fb+4), b1=ib_g(s,fb+5),
      ef=(b0>0&&b1>=b0) ? iterate(ib_eff_prop_tok,b1-b0+1,0,s,src,b0) : 0 in
  ef!=0 ? ib_set2(s,352256+fi,1,353280,1) : s;
fn ib_eff_prop_pass(s:ints,k:int,src:ints) -> ints =
  ib_g(s,353280)==0 ? s :
  iterate(ib_eff_prop_fn,ib_g(s,5),ints_set(s,353280,0),src);
fn ib_eff_prop_all(s:ints,src:ints) -> ints =
  iterate(ib_eff_prop_pass,16,ints_set(iterate(ib_eff_init_fn,ib_g(s,5),s,src),353280,1),src);
fn ib_emit_call_mark_eff(s:ints,callee:int) -> ints =
  callee>=0&&callee<1024&&ib_g(s,352256+callee)!=0 ? ints_set(s,353300+ib_g(s,17),1) : s;
fn ib_emit_call_mid_b(s:ints,ck:int,callee:int,argc:int,vsp:int,vb:int,oc:int,need:int) -> ints =
  need>0 ? (argc!=need ? ib_fail(s) : (ck==2&&ib_g(s,0)!=1 ? s :
  let a0=ib_g(s,vb) in
  ck==2||ck==10||ck==16 ? ib_row_alloc(ib_vp(s,vsp,1),ck==2?25:ck==10?44:31,a0,0,0,0) :
  ck==13||ck==29||(ck>=6&&ck<=9) ? (ib_row_alloc((ib_vp(s,vsp,2)),(ck==13?28:ck==29?43:ck==9?27:ck+30),a0,(ib_g(s,vb+1)),0,0)) :
  ck==14||ck==17||ck>=3&&ck<=4||ck==12 ? (ib_row_alloc(ib_vp(s,vsp,3),(ck==14?29:ck==17?32:ck==3?26:ck==12?45:23),a0,ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ib_fail(s))) :
  ck==11 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ib_vp(ib_f255_n(ib_vp(s,vsp,2),8),vsp,2),45,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,17)+1,0)) :
  (ck>=18&&ck<=24 ? (ck==19||ck==23 ? (argc!=1 ? ib_fail(s) : (let r=ib_g(s,17)+1,s0=ib_rapk(ib_f255_n(ib_vpop(s,vsp),4),vsp,1,36,ib_g(s,vb),r) in
  ck==19 ? ib_rapk(s0,vsp,1,4,r,r+1) : s0)) :
  argc!=2 ? ib_fail(s) : ib_ck18_go(s,ck,vsp,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,17)+1)) :
  ck>=25&&ck<=26||ck==28 ? (argc!=2 ? ib_fail(s) : ib_emit_ck2568(s,ck,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,17)+1,vsp)) :
  ck==27 ? (argc!=3 ? ib_fail(s) : ib_emit_ck27(s,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,17)+1,vsp)) :
  (ib_emit_call_go(ib_emit_call_mark_eff(ib_row_alloc(ib_vp(s,vsp,argc),ck==5 ? 61 : ck==30 ? 46 : 19,ib_g(s,380000+48*callee+7),argc,ib_g(s,vb),0),callee),argc,oc,vb)));
fn ib_emit_cli(s:ints,ck:int,argc:int,vsp:int,vb:int) -> ints =
  let eff=ib_g(s,915010) in
  ck==31 ? (argc!=0 ? ib_fail(s) : ib_row_alloc(s,62,0,0,0,0)) :
  ck==32 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),63,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==38 ? (argc!=1 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),69,ib_g(s,vb),0,0,0)) :
  ck==33 ? (argc!=1||(eff&256)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),64,ib_g(s,vb),0,0,0)) :
  ck==34 ? (argc!=1||(eff&8)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),65,ib_g(s,vb),0,0,0)) :
  ck==35 ? (argc!=3||(eff&2)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),66,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==36 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),67,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==37 ? (argc!=4||(eff&1)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),68,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
  ck==39 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),70,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==40 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),71,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==41 ? (argc!=2||(eff&3)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),72,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==42 ? (argc!=1||(eff&64)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),73,ib_g(s,vb),0,0,0)) :
  ck==43 ? (argc!=3||(eff&3)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),74,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==44 ? (argc!=2 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),75,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==45 ? (argc!=3 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),76,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==46 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),77,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==47 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),78,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==48 ? (argc!=5||(eff&4)==0 ? ib_fail(s) : (let a0=ib_g(s,vb),a1=ib_g(s,vb+1),a2=ib_g(s,vb+2),a3=ib_g(s,vb+3),a4=ib_g(s,vb+4),oc=ib_g(s,8) in ints_set(ib_row_alloc(ib_vp(s,vsp,5),79,a0,a1,a2,a3),oc+5,a4))) :
  ck==49 ? (argc!=2||(eff&512)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),80,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==50 ? (argc!=0||(eff&1024)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,0),81,0,0,0,0)) :
  ck==51 ? (argc!=3||(eff&2048)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),82,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==52 ? (argc!=4||(eff&4096)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),83,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
  ck==53 ? (argc!=2||(eff&176)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),84,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==54 ? (argc!=2||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),85,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
  ck==55 ? (argc!=3||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),86,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
  ck==56 ? (argc!=1||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),87,ib_g(s,vb),0,0,0)) :
  ck==57 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),88,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==58 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),89,ib_g(s,vb),0,0,0)) :
ck==59 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),90,ib_g(s,vb),0,0,0)) :
ck==60 ? (argc!=0||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(s,91,0,0,0,0)) :
ck==61 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),92,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==62 ? (argc!=3||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),93,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==63 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),94,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==64 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),95,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==65 ? (argc!=5||(eff&4)==0 ? ib_fail(s) : (let a0=ib_g(s,vb),a1=ib_g(s,vb+1),a2=ib_g(s,vb+2),a3=ib_g(s,vb+3),a4=ib_g(s,vb+4),oc=ib_g(s,8) in ints_set(ib_row_alloc(ib_vp(s,vsp,5),96,a0,a1,a2,a3),oc+5,a4))) :
ck==66 ? (argc!=2||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),97,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==67 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),98,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==68 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),99,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==69 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),100,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==70 ? (argc!=4||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),101,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
ck==71 ? (argc!=0||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(s,102,0,0,0,0)) :
ck==72 ? (argc!=3||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),103,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==73 ? (argc!=2||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),104,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==74 ? (argc!=2||(eff&128)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),105,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==75 ? (argc!=2||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),106,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==76 ? (argc!=4||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),107,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
ck==77 ? (argc!=3||(eff&8)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),108,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==78 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),109,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==79 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),110,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==80 ? (argc!=2||(eff&64)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),111,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==81 ? (argc!=0 ? ib_fail(s) : ib_row_alloc(s,112,0,0,0,0)) :
ck==82 ? (argc!=5||(eff&64)==0 ? ib_fail(s) : (let a0=ib_g(s,vb),a1=ib_g(s,vb+1),a2=ib_g(s,vb+2),a3=ib_g(s,vb+3),a4=ib_g(s,vb+4),oc=ib_g(s,8) in ints_set(ib_row_alloc(ib_vp(s,vsp,5),113,a0,a1,a2,a3),oc+5,a4))) :
ck==83 ? (argc!=2||(eff&64)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),114,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==84 ? (argc!=3||(eff&64)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),115,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==85 ? (argc!=0||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(s,116,0,0,0,0)) :
ck==86 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),117,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==87 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),118,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==88 ? (argc!=2||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),119,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==89 ? (argc!=0||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(s,120,0,0,0,0)) :
ck==90 ? (argc!=3||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),121,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==91 ? (argc!=4||(eff&7680)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),122,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
ck==92 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),123,ib_g(s,vb),0,0,0)) :
ck==93 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),124,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==94 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),125,ib_g(s,vb),0,0,0)) :
ck==95 ? (argc!=2||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),126,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==96 ? (argc!=2||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),127,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==97 ? (argc!=3||(eff&54)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),128,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==98 ? (argc!=4||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),129,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
ck==99 ? (argc!=4||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),130,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
ck==100 ? (argc!=2||(eff&6)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),131,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==101 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),132,ib_g(s,vb),0,0,0)) :
ck==102 ? (argc!=2||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),133,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==103 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),134,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==104 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),135,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==105 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),136,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==106 ? (argc!=2||(eff&7)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),137,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==107 ? (argc!=4||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,4),138,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),ib_g(s,vb+3))) :
ck==108 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),139,ib_g(s,vb),0,0,0)) :
ck==109 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),140,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==110 ? (argc!=1||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,1),141,ib_g(s,vb),0,0,0)) :
ck==111 ? (argc!=3||(eff&4)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),142,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==112 ? (argc!=3||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),143,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==113 ? (argc!=3||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),144,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==114 ? (argc!=3||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),145,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==115 ? (argc!=2||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),146,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==116 ? (argc!=2||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,2),147,ib_g(s,vb),ib_g(s,vb+1),0,0)) :
ck==117 ? (argc!=3||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),148,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==118 ? (argc!=3||(eff&304)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),149,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==119 ? (argc!=3||(eff&48)==0 ? ib_fail(s) : ib_row_alloc(ib_vp(s,vsp,3),150,ib_g(s,vb),ib_g(s,vb+1),ib_g(s,vb+2),0)) :
ck==120 ? (argc!=5||(eff&48)==0 ? ib_fail(s) : (let a0=ib_g(s,vb),a1=ib_g(s,vb+1),a2=ib_g(s,vb+2),a3=ib_g(s,vb+3),a4=ib_g(s,vb+4),oc=ib_g(s,8) in ints_set(ib_row_alloc(ib_vp(s,vsp,5),151,a0,a1,a2,a3),oc+5,a4))) :
  ib_fail(s);
fn ib_emit_call(s:ints,ck:int,callee:int,argc:int) -> ints =
  let vsp=ib_g(s,14) in
  ck>=31&&ck<=116 ? (vsp<argc ? ib_fail(s) : ib_emit_cli(s,ck,argc,vsp,368000+vsp-argc)) :
  vsp<argc||argc<1 ? ib_fail(s) :
  ck==15 ? (ib_row_alloc((ib_vp(s,vsp,argc)),30,argc-1,0,0,0)) :
  let vb=368000+vsp-argc,oc=ib_g(s,8) in
  ck==21 ? ib_emit_ck21(s,vsp,vb,oc,argc) :
  argc>18 ? ib_fail(s) :
  (ib_emit_call_mid_b(s,ck,callee,argc,vsp,vb,oc,ck==2||ck==10||ck==16 ? 1 : ck==13||ck==29||(ck>=6&&ck<=9) ? 2 : ck>=3&&ck<=4||ck==12||ck==14||ck==17 ? 3 : 0));

fn ib_emit_u12(s:ints,v:int) -> ints =
  let oc=ib_g(s,8) in
  ib_s2((ib_row_alloc(s,2,0,0,0,0)),oc+3,v&255,v>>8);

fn ib_ints_is_zero(s:ints,r:int) -> bool =
  let o=ib_g(s,8)-11 in
  r==ib_g(s,17)&&ib_g(s,o)==2&&
  (ib_g(s,o+3)|ib_g(s,o+4)|ib_g(s,o+5)|ib_g(s,o+6)|ib_g(s,o+7)|ib_g(s,o+8)|ib_g(s,o+9)|ib_g(s,o+10))==0;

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



fn ib_parse_ident_go(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let nextk=ti+1<ib_g(s,12) ? ib_tk(s,ti+1,0) : 0 in
  nextk==20 ? (let ck=ib_builtin(src,tp,tl) in
  ck==5||ck==30 ? (
    ti+3>=ib_g(s,12)||ib_tk(s,ti+2,0)!=1||ib_tk(s,ti+3,0)!=22 ? ib_fail(s) :
    ib_parse_iter(ib_s2(s,22,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)),src,ti,ck)
  ) :
  ck>=2 ? ib_adv(ib_opush(s,4,ck,0,0),ti+2,0) :
  let cfi=ib_find_fn_go(s,src) in
  cfi<0 ? ib_fail(s) : ib_adv(ib_opush(ib_queue_fn(s,cfi),4,1,cfi,0),ti+2,0)) : (let er=ib_find_env_go(s,src) in
  er>0 ? ib_adv(ib_vpush(s,er),ti+1,1) :
  let osp=ib_g(s,15),at=335000+4*(osp-1) in
  osp>0&&ib_g(s,at)==4&&ib_g(s,at+1)==15&&ib_g(s,at+3)==0&&(tl==4&&ib_p3(src,tp)==1979124&&ib_c(src,tp+3)==116) ?
    ib_adv((ib_row_alloc(s,41,5,0,0,0)),ti+1,1) :
  let pi=ib_find_param_go(s,src),pr=pi>=0 ? ib_g(s,30+pi) : 0 in
  pi<0 ? (let vi=ib_find_var(s,src,tp,tl) in vi<0 ? ib_fail(s) : ib_adv(ib_emit_c64(s,ib_g(s,916280+4*vi+3)),ti+1,1)) :
  pr>0 ? ib_adv(ib_vpush(s,pr),ti+1,1) :
  ib_adv(ints_set(ib_row_alloc(s,1,pi,0,0,ib_g(s,ib_pf_at(ib_g(s,10),pi,0))),30+pi,ib_g(s,17)+1),ti+1,1));
fn ib_unesc_byte(c:int) -> int =
  c==110 ? 10 : c==114 ? 13 : c==116 ? 9 : c==48 ? 0 : c;

fn ib_copy_lit_step(s:ints,k:int,src:ints,sp:int,dp:int) -> ints =
  let c=ints_get(src,sp+k,0), esc=ib_g(s,25), ol=ib_g(s,24) in
  esc==1 ? ib_set2(ints_set(s,dp+ol,ib_unesc_byte(c)),24,ol+1,25,0) :
  c==92 ? ints_set(s,25,1) :
  ib_set2(s,dp+ol,c,24,ol+1);

fn ib_lit_hash(s:ints,p:int,olen:int) -> int =
  ((olen*131)+ib_g(s,p)*31+ib_g(s,p+(olen>>1))*17+ib_g(s,p+olen-1))&511;

fn ib_lit_eq_step(acc:int,k:int,s:ints,pa:int,pb:int) -> int =
  acc==0 ? 0 : (ib_g(s,pa+k)==ib_g(s,pb+k) ? 1 : 0);

fn ib_emit_text_dedup(s1:ints,lcur:int,olen:int) -> ints =
  olen==0 ? ib_row_alloc(s1,40,0,0,0,0) :
  let h=ib_lit_hash(s1,917504+lcur,olen), ent=915100+2*h,
      mo1=ib_g(s1,ent), ml=ib_g(s1,ent+1) in
  mo1>0&&ml==olen&&iterate(ib_lit_eq_step,olen,1,s1,917504+(mo1-1),917504+lcur)==1 ?
    ib_row_alloc(s1,40,mo1-1,olen,0,0) :
  ib_row_alloc(ints_set(ib_s2(s1,ent,lcur+1,olen),917503,lcur+olen),40,lcur,olen,0,0);

fn ib_emit_text(s:ints,src:ints,tp:int,tl:int) -> ints =
  let raw_len=tl>=2 ? tl-2 : 0, lcur=ib_g(s,917503) in
  lcur<0||lcur+raw_len>131072 ? ib_fail(s) :
  let s1=iterate(ib_copy_lit_step,raw_len,ib_set2(s,24,0,25,0),src,tp+1,917504+lcur),
      olen=ib_g(s1,24) in
  ib_emit_text_dedup(s1,lcur,olen);

fn ib_pfx_17_go(s:ints,ti:int,osp:int,at:int,base:int) -> ints =
  ti+1>=ib_g(s,12)||ib_tk(s,ti+1,0)!=20 ? ib_fail(s) :
  osp>0&&ib_g(s,at)==4&&ib_g(s,at+1)==3&&ib_g(s,at+3)==0&&base+4<332000 ?
    ib_adv(ib_opush(ib_s4(s,at,9,base,0,0),10,base,0,0),ti+2,0) :
  ib_adv(ib_opush(s,4,21,0,0),ti+2,0);

fn ib_pfx_21_go(s:ints,ti:int,osp:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  tag==10&&a2==0&&a3==0 ? ib_adv((osp>=2&&ib_g(s,335000+4*(osp-2))==9 ? ib_vpush(ib_opop(ib_s2(s,a1-2,0,0),osp),0) : (ib_row_alloc((ib_opop(ib_s2(s,a1-2,0,0),osp)),42,0,0,0,0))),ti+1,1) :
  tag==4&&a1==21&&a3==0 ? ib_adv((ib_row_alloc((ib_opop(s,osp)),42,0,0,0,0)),ti+1,1) :
  tag==4&&a1==31&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),31,0,0),ti+1,1) :
  tag==4&&a1==50&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),50,0,0),ti+1,1) :
  tag==4&&a1==60&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),60,0,0),ti+1,1) :
  tag==4&&a1==71&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),71,0,0),ti+1,1) :
  tag==4&&a1==81&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),81,0,0),ti+1,1) :
  tag==4&&a1==85&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),85,0,0),ti+1,1) :
  tag==4&&a1==89&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),89,0,0),ti+1,1) :
  tag==4&&a1==1&&a3==0&&ib_g(s,380000+48*a2+2)==0 ?
    ib_adv(ib_emit_call((ib_row_alloc((ib_opop(s,osp)),2,0,0,0,0)),1,a2,1),ti+1,1) : ib_fail(s);

fn ib_pfx_21_b(s:ints,ti:int,osp:int,at:int) -> ints =
  osp>0 ? ib_pfx_21_go(s,ti,osp,ib_g(s,at),ib_g(s,at+1),ib_g(s,at+2),ib_g(s,at+3)) : ib_pfx_21_go(s,ti,0,0,0,0,0);

fn ib_parse_pfx_go(s:ints,src:ints,ti:int,tk:int,tp:int,tl:int) -> ints =
  tk>=2&&tk<=3||tk>=13&&tk<=14 ? ib_adv(tk==2?(let oc=ib_g(s,8) in
  ib_emit_int_go((ib_row_alloc(s,2,0,0,0,0)),src,tp,tl,oc)):tk==3?ib_emit_text(s,src,tp,tl):(ib_row_alloc(s,(31-tk),0,0,0,0)),ti+1,1) :
  tk==1 ? (ib_parse_ident_go(ib_s2(s,22,tp,tl),src,ti,tp,tl)) :
  tk==20||tk==37||tk==39||tk==11 ? (tk==11 ? (ti+2>=ib_g(s,12)||ib_tk(s,ti+1,0)!=1||ib_tk(s,ti+2,0)!=26 ? ib_fail(s) : ib_adv(ib_opush(s,7,ib_g(s,16),ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)),ti+3,0)) :
  ib_adv(ib_opush(s,tk==20?3:2,tk==20?0:tk,tk==20?0:70,0),ti+1,0)) :
  tk==17 ? (let osp=ib_g(s,15) in
  ib_pfx_17_go(s,ti,osp,335000+4*(osp-1),ib_g(s,27)+2)) :
  tk==56 ? ib_adv(ib_opush(s,15,0,0,0),ti+1,0) :
  tk==61 ? ib_adv(ib_opush(s,14,ib_g(s,16),0,0),ti+1,0) :
  tk==21 ? (let sp=ib_g(s,15) in ib_pfx_21_b(s,ti,sp,335000+4*(sp-1))) : ib_fail(s);

fn ib_env_push(s:ints,p:int,l:int,r:int) -> ints =
  let esp=ib_g(s,16),at=340000+3*esp in
  esp>=512 ? ib_fail(s) : ints_set(ib_s3(s,at,p,l,r),16,esp+1);

fn ib_ep_vpop(s:ints,vsp:int,a2:int,a3:int) -> ints =
  ib_env_push(ib_vpop(s,vsp),a2,a3,ib_vt(s,vsp));

fn ib_infix_dot(s:ints,src:ints,ti:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<1||ti+1>=ib_g(s,12)||ib_tk(s,ti+1,0)!=1 ? ib_fail(s) :
  let fi=ib_find_fld(s,src,ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)) in
  fi<0 ? ib_fail(s) :
  let base=ib_vt(s,vsp),s0=ib_vpop(s,vsp) in
  ti+2<ib_g(s,12)&&ib_tk(s,ti+2,0)==26 ? ib_adv(ib_opush(s0,12,base,fi,0),ti+3,0) :
  ib_adv(ib_emit_fld_get(s0,base,0,fi),ti+2,1);
fn ib_infix_lbr(s:ints,ti:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<1 ? ib_fail(s) : ib_adv(ib_opush(ib_vpop(s,vsp),11,ib_vt(s,vsp),0,0),ti+1,0);
fn ib_delim_rbr(s:ints,src:ints,ti:int,osp:int,vsp:int,a1:int) -> ints =
  vsp<1||ti+2>=ib_g(s,12)||ib_tk(s,ti+1,0)!=60||ib_tk(s,ti+2,0)!=1 ? ib_fail(s) :
  let fi=ib_find_fld(s,src,ib_tk(s,ti+2,1),ib_tk(s,ti+2,2)) in
  fi<0 ? ib_fail(s) :
  let idx=ib_vt(s,vsp),s0=ib_vpop(ib_opop(s,osp),vsp) in
  ti+3<ib_g(s,12)&&ib_tk(s,ti+3,0)==26 ? ib_adv(ib_opush(s0,13,a1,fi,idx),ti+4,0) :
  ib_adv(ib_emit_fld_get(s0,a1,idx,fi),ti+3,1);
fn ib_match_arm_fin(sc:ints,md1:int,rc:int,ti:int) -> ints =
  ib_adv(ib_opush(ib_vpop1(sc),16,md1,rc,0),ti+3,0);
fn ib_match_arm_push(s:ints,md1:int,subj:int,tg:int,is_last:int,ti:int) -> ints =
  is_last==1 ? ib_adv(ib_opush(s,16,md1,0,0),ti+3,0) :
  ib_match_arm_fin(ib_emit_rc(s,11,subj,tg),md1,ib_g(s,17)+2,ti);
fn ib_match_open_v(s:ints,ti:int,vi:int,subj:int,md:int) -> ints =
  let eid=ib_g(s,916280+4*vi+2),tg=ib_g(s,916280+4*vi+3),cnt=ib_g(s,916210+4*eid+3),
      all=(1<<cnt)-1,bit=1<<tg,s1=ints_set(ib_s4(s,916550+4*md,subj,eid,bit,cnt),916204,md+1) in
  ib_match_arm_push(s1,md+1,subj,tg,bit==all ? 1 : 0,ti);
fn ib_match_open(s:ints,src:ints,ti:int) -> ints =
  let osp=ib_g(s,15),vsp=ib_g(s,14),md=ib_g(s,916204),ed=ib_g(s,12) in
  osp<1||ib_g(s,335000+4*(osp-1))!=15||vsp<1||md>=16||ti+2>=ed||ib_tk(s,ti+1,0)!=1||ib_tk(s,ti+2,0)!=47 ? ib_fail(s) :
  let vi=ib_find_var(s,src,ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)) in
  vi<0 ? ib_fail(s) :
  ib_match_open_v(ib_vpop(ib_opop(s,osp),vsp),ti,vi,ib_vt(s,vsp),md);
fn ib_match_comma_v(s:ints,ti:int,osp:int,vsp:int,md1:int,rc:int,vi:int) -> ints =
  let mb=916550+4*(md1-1),subj=ib_g(s,mb),eid=ib_g(s,mb+1),seen=ib_g(s,mb+2),cnt=ib_g(s,mb+3),
      veid=ib_g(s,916280+4*vi+2),tg=ib_g(s,916280+4*vi+3),bit=1<<tg,all=(1<<cnt)-1,nseen=seen|bit in
  veid!=eid||(seen&bit)!=0 ? ib_fail(s) :
  let rthen=ib_vt(s,vsp),s1=ib_opush(ib_vpop(ib_opop(ints_set(s,mb+2,nseen),osp),vsp),6,rc,rthen,0) in
  ib_match_arm_push(s1,md1,subj,tg,nseen==all ? 1 : 0,ti);
fn ib_match_comma(s:ints,src:ints,ti:int,osp:int,vsp:int,md1:int,rc:int) -> ints =
  let ed=ib_g(s,12) in
  vsp<1||rc<=0||ti+2>=ed||ib_tk(s,ti+1,0)!=1||ib_tk(s,ti+2,0)!=47 ? ib_fail(s) :
  let vi=ib_find_var(s,src,ib_tk(s,ti+1,1),ib_tk(s,ti+1,2)) in
  vi<0 ? ib_fail(s) :
  ib_match_comma_v(s,ti,osp,vsp,md1,rc,vi);
fn ib_match_close(s:ints,ti:int,osp:int,vsp:int,md1:int,rc:int) -> ints =
  let mb=916550+4*(md1-1),seen=ib_g(s,mb+2),cnt=ib_g(s,mb+3),all=(1<<cnt)-1 in
  vsp<1||rc!=0||seen!=all ? ib_fail(s) :
  let s1=ints_set(ib_opop(s,osp),916204,md1-1),
      s2=cnt>1 ? iterate(ib_reduce_step,cnt-1,s1,0) : s1 in
  ib_adv(s2,ti+1,1);
fn ib_delim_hi(s:ints,src:ints,ti:int,tk:int,osp:int,vsp:int,at:int,tag:int,a1:int,a2:int,a3:int) -> ints =
  ib_g(s,0)!=1 ? s :
  tk==64&&tag==11 ? ib_delim_rbr(s,src,ti,osp,vsp,a1) :
  tk>=21&&tk<=22&&tag==10&&vsp>=1 ? ib_ints_save(s,at,a1,a2,a3,ib_vt(s,vsp),tk==21?1:0,ti) :
  tk==23 ? (tag!=5||vsp<1 ? ib_fail(s) : ib_adv(ib_vpop(ib_set2(s,at,6,at+2,ib_vt(s,vsp)),vsp),ti+1,0)) :
  (tk==22 ? (
    tag==16 ? ib_match_comma(s,src,ti,osp,vsp,a1,a2) :
    tag==4||tag==9 ? ib_adv(ints_set(s,at+3,a3+1),ti+1,0) :
    tag==7&&vsp>=1&&ti+2<ib_g(s,12)&&ib_tk(s,ti+1,0)==1&&ib_tk(s,ti+2,0)==26 ?
      (let s1=ib_ep_vpop(s,vsp,a2,a3) in ib_adv(ib_s2(s1,at+2,ib_tk(s1,ti+1,1),ib_tk(s1,ti+1,2)),ti+3,0)) : ib_fail(s)
  ) :
  tk==12||(tk==24&&tag==7) ? (tag!=7||vsp<1 ? ib_fail(s) : ib_adv(ints_set(ib_ep_vpop(s,vsp,a2,a3),at,8),ti+1,0)) :
  tk==62 ? (tag==16 ? ib_match_close(s,ti,osp,vsp,a1,a2) : tag!=14||vsp<1 ? ib_fail(s) : ib_adv(ib_opop(s,osp),ti+1,1)) :
  (tk==21 ? (
    tag>=3&&tag<=4 || (tag==9&&a3==2) ?
      (let s0=ib_opop(s,osp) in ib_adv(tag==3?s0:tag==4?ib_emit_call(s0,a1,a2,a3+1):ib_ints_finish_get(s0,a1,ib_g(s,a1-2),ib_g(s,a1-1)),ti+1,1)) :
    ib_fail(s)
  ) :
  tk==24 ? (osp!=0||vsp!=1 ? ib_fail(s) : ints_set(s,11,ti+1)) : ib_fail(s)));

fn ib_parse_delim_b(s:ints,src:ints,ti:int,tk:int,osp:int,vsp:int,at:int) -> ints =
  osp>0 ? ib_delim_hi(s,src,ti,tk,osp,vsp,at,ib_g(s,at),ib_g(s,at+1),ib_g(s,at+2),ib_g(s,at+3)) : ib_delim_hi(s,src,ti,tk,0,vsp,at,0,0,0,0);
fn ib_parse_delim_go(s:ints,src:ints,ti:int,tk:int) -> ints =
  let sp=ib_g(s,15) in ib_parse_delim_b(s,src,ti,tk,sp,ib_g(s,14),335000+4*(sp-1));
fn ib_parse_qmark(s:ints,ti:int) -> ints =
  let vsp=ib_g(s,14) in
  vsp<1 ? ib_fail(s) :
  ib_adv(ib_opush(ib_vpop(s,vsp),5,ib_vt(s,vsp),0,0),ti+1,0);

fn ib_parse_infix(s:ints,src:ints,ti:int) -> ints =
  let tk=ib_tk(s,ti,0),pr=(tk>=28&&tk<=38 ? (tk>=36 ? (tk==38?60:50) : tk>=32 ? 40 : tk>=30 ? 30 : 10*(tk-27)) : tk==44 ? 22 : tk==45 ? 23 : tk==40 ? 25 : tk==41||tk==46 ? 45 : tk>=42&&tk<=43 ? 60 : 0) in
  tk==60 ? ib_infix_dot(ib_reduce(s,70),src,ti) :
  tk==63 ? ib_infix_lbr(ib_reduce(s,70),ti) :
  pr>0 ? ib_adv(ib_opush(ib_reduce(s,pr),1,tk,pr,0),ti+1,0) :
  tk==61 ? ib_match_open(ib_reduce(s,0),src,ti) :
  tk==27 ? ib_parse_qmark(ib_reduce(s,10),ti) :
  ib_parse_delim_go(ib_reduce(s,0),src,ti,tk);

fn ib_parse_step(s:ints,k:int,src:ints) -> ints =
  let ti=ib_g(s,11),ed=ib_g(s,12) in
  ib_g(s,0)!=1||ti>ed ? s :
  ib_g(s,13)==0 ? (ib_parse_pfx_go(s,src,ti,ib_tk(s,ti,0),ib_tk(s,ti,1),ib_tk(s,ti,2))) : ib_parse_infix(s,src,ti);

// Compile one queued function into 61423 format
fn ib_write_ptypes(s:ints,k:int,hdr:int) -> ints =
  let t=ib_g(s,ib_pf_at(ib_g(s,10),k,0)),off=k%6,
      idx=hdr+9+off,v=k<6 ? t : ib_g(s,idx)+(k<12 ? 8 : k<18 ? 64 : 512)*t in
  ib_set2(s,30+k,0,idx,v);

fn ib_compile_fn_done(s:ints,hdr:int) -> ints =
  let n=ib_g(s,17) in
  ib_g(s,0)!=1||n<1||ib_g(s,14)!=1 ? ib_fail(s) :
  ib_s2(s,hdr+5,n,ib_g(s,368000));

fn ib_cfn_s1(s0:ints,hdr:int,ar:int,fi:int) -> ints =
  ar==0 ? ints_set(s0,hdr+9,1) : iterate(ib_write_ptypes,ar,ints_set(s0,10,fi),hdr);
fn ib_compile_fn_run(s:ints,src:ints,fi:int,fb:int,hdr:int,ar:int,b0:int,b1:int) -> ints =
  let ear=ar==0 ? 1 : ar in
  ib_compile_fn_done(
    iterate(ib_parse_step,b1-b0+1,
      ib_set2(ib_s5(ib_s4(ib_cfn_s1(ib_s2(ib_s5(s,hdr,ib_g(s,fb+7),0,0,2,hdr-2048+15),hdr+7,ear,ib_g(s,fb+3)),hdr,ar,fi),10,fi,b0,b1,0),13,0,0,0,0,0),8,hdr+15,27,329000),
      src),
    hdr);

fn ib_compile_fn(s:ints,q:int,src:ints) -> ints =
  ib_g(s,0)!=1||q>=ib_g(s,6) ? s :
  let fi=ib_g(s,430000+q),fb=380000+48*fi,hdr=ib_g(s,8),ar=ib_g(s,fb+2),
      b0=ib_g(s,fb+4),b1=ib_g(s,fb+5) in
  hdr+15>315000||ar<0||ar>20||b0<=0||b1<b0 ? ib_fail(s) :
  ib_compile_fn_run(s,src,fi,fb,hdr,ar,b0,b1);
fn ib_copy_pool_out(s:ints,k:int,oc:int) -> ints =
  ints_set(s,oc+k,ib_g(s,917504+k));

fn ib_finish(s:ints) -> ints =
  ib_g(s,0)!=1 ? s :
  let qc=ib_g(s,6),tr=ib_g(s,9),oc=ib_g(s,8),ln=oc-2048,
      pl=ib_g(s,917503),tot=ln+pl,
      tfi=ib_g(s,21),esym=ib_g(s,380000+48*tfi+7) in
  qc<1||tr<1||tr>28200||pl<0||pl>131072||8+15*qc+11*tr!=ln||oc+pl>340000 ? ib_fail(s) :
  let s1=iterate(ib_copy_pool_out,pl,s,oc) in
  ints_set(ib_s4(ib_s4(s1,2048,61423,1+(ib_g(s,915010)<<8),qc,tr),2052,esym,tot,ib_g(s,5)+2,pl),1,tot);

fn ib_build_after_scan(s:ints,src:ints,ordinal:int) -> ints =
  let fc=ib_g(s,5),tfi=ordinal<0 ? fc-1 : ordinal in
  ib_g(s,0)!=1||ib_g(s,20)!=0||fc<1||tfi<0||tfi>=fc ? ib_fail(s) :
  ib_finish(iterate(ib_compile_fn,1024,ib_queue_fn(ib_set2(ib_set2(ib_eff_prop_all(s,src),6,0,8,2056),9,0,21,tfi),tfi),src));

fn ib_after_lex(s:ints,src:ints,ordinal:int) -> ints =
  ib_build_after_scan(iterate(ib_scan_tok,ib_g(s,2),s,src),src,ordinal);

fn ib_lex_finish(s0:ints,src:ints,n:int,ordinal:int) -> ints =
  ib_after_lex((ib_g(s0,0)!=1 ? s0 : ib_lex_end_go(s0,src,n,ib_g(s0,4),ib_g(s0,19))),src,ordinal);

fn gs_source_inventory_build(s:ints,src:ints,n:int,ordinal:int) -> ints =
  ints_len(s)!=1048576||n<1||n>ints_len(src)||n>524288 ? ints_set(s,0,0) :
  ib_lex_finish(iterate(ib_lex_byte,n,ib_set2(ib_set2(ib_st(ib_set2(ib_set2(s,0,1,2,0),4,0,5,0),0),29,0,915001,0),915010,0,917503,0),src),src,n,ordinal);
