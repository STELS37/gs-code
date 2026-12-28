// S2 cap codes (s[0] != 1, fail-closed): -201 E_S2_CAP_EXCEEDED:literal_pool_cap(pl>131072), -202 E_S2_CAP_EXCEEDED:fn_table_cap(f>1024), -203 E_S2_CAP_EXCEEDED:ir_row_cap(n>33600).
// Native source inventory (61423) to typed record graph (61101).
// Semantic failure -211 in status 0: checked operand type mismatch; -213 int expected/bool actual; -214 bool expected/int actual.
// Explicit physical region geometry is supplied separately from authored source.
// Dual-mode 1M (1048576) / 2M (2097152) layout helpers.
/// Computes source-inventory-resolver dc loc.
fn dc_loc(s:ints) -> int = ints_len(s)==4194304 ? 3710000 : ints_len(s)==2097152 ? 1800000 : 880000;
/// Computes source-inventory-resolver dc function.
fn dc_fn(s:ints) -> int = ints_len(s)==4194304 ? 3720000 : ints_len(s)==2097152 ? 1810000 : 920000;
/// Computes source-inventory-resolver dc q.
fn dc_q(s:ints) -> int = ints_len(s)==4194304 ? 4085000 : ints_len(s)==2097152 ? 1910000 : 970000;
/// Computes source-inventory-resolver dc qf.
fn dc_qf(s:ints) -> int = ints_len(s)==4194304 ? 4094000 : ints_len(s)==2097152 ? 1912048 : 971024;
/// Computes source-inventory-resolver dc qo.
fn dc_qo(s:ints) -> int = ints_len(s)==4194304 ? 4103000 : ints_len(s)==2097152 ? 1914096 : 972048;
/// Computes source-inventory-resolver dc qi.
fn dc_qi(s:ints) -> int = ints_len(s)==4194304 ? 4112000 : ints_len(s)==2097152 ? 1916144 : 973072;
/// Computes source-inventory-resolver dc qcap.
fn dc_qcap(s:ints) -> int = ints_len(s)==4194304 ? 8192 : ints_len(s)==2097152 ? 2048 : 1024;
/// Computes source-inventory-resolver dc ncap.
fn dc_ncap(s:ints) -> int = ints_len(s)==4194304 ? 131072 : ints_len(s)==2097152 ? 65536 : 33600;
/// Computes source-inventory-resolver dc plcap.
fn dc_plcap(s:ints) -> int = ints_len(s)==4194304 ? 400000 : ints_len(s)==2097152 ? 200000 : 131072;
/// Computes source-inventory-resolver dc gcap.
fn dc_gcap(s:ints) -> int = ints_len(s)==4194304 ? 1920000 : ints_len(s)==2097152 ? 950000 : 524288;
/// Computes source-inventory-resolver dc lncap.
fn dc_lncap(s:ints) -> int = ints_len(s)==4194304 ? 3700000 : ints_len(s)==2097152 ? 1850000 : 760000;
/// Updates state for source-inventory-resolver dc bad.
fn dc_bad(s:ints) -> ints = ints_set(s,5,0);
/// v1 plain tags; v2/v3 bounded row provenance.
fn dc_tag(g:ints,row:int) -> int =
  let t=ints_get(g,row,-1) in (ints_get(g,1,-1)&255)>=2?(t<0||(t>>8)>1048576||(t&255)==0&&t!=0?-1:t&255):t;
/// Publish an invalid-only position word for the first checked row mismatch.
fn dc_diag_row(s:ints,g:ints,row:int) -> ints =
  let d=ints_get(s,0,0),argpos=ints_get(s,1,0) in
  d==-211||d==-213||d==-214 ?
    (let pos=argpos!=0?argpos:((ints_get(g,1,-1)&255)>=2?ints_get(g,row,0)>>8:0) in ints_set(s,1,pos>0&&pos<=1048576?pos:0)) : s;
/// Use the established semantic mismatch codes for inferred and declared types.
fn dc_mismatch(s:ints,wanted:int,actual:int) -> ints =
  dc_bad(ints_set(s,0,wanted==1&&actual==2?-213:wanted==2&&actual==1?-214:-211));
/// Computes source-inventory-resolver dc type.
fn dc_type(t:int) -> int = t==4 ? 3 : (t>=1&&t<=2)||(t>=5&&t<=6) ? t : 0;
/// Computes source-inventory-resolver dc form.
fn dc_form(g:ints,p:int,k:int) -> int =
 let w=ints_get(g, p+9+(k%6), -1),sh=3*(k/6) in
 w<0?0:dc_type((w>>sh)&7);
/// Computes source-inventory-resolver dc typeof.
fn dc_typeof(s:ints,n:int) -> int = n>0&&n<=ints_get(s, 4, -1) ? ints_get(s, (2057+26*(n-1))+1, -1) : 0;
/// Updates state for source-inventory-resolver dc zero flag.
fn dc_zero_flag(s:ints,i:int) -> ints = ints_set(s,dc_qf(s)+i,0);
/// Updates state for source-inventory-resolver dc zero id.
fn dc_zero_id(s:ints,i:int) -> ints = ints_set(s,dc_qi(s)+i,0);
/// Updates state for source-inventory-resolver dc initialize.
fn dc_init(s:ints,g:ints,f:int) -> ints =
 let mx=ints_get(g, 6, -1)+2,id_lim=mx<65536 ? mx : 65536 in
 iterate(dc_zero_id,id_lim,iterate(dc_zero_flag,f,ints_set(dc_s5(ints_set(s,1,0),2,8,0,0,1,0),7,0)));
/// Computes source-inventory-resolver dc find step.
fn dc_find_step(old:int,i:int,s:ints,g:ints,id:int) -> int =
 ints_get(g, ints_get(s, dc_q(s)+i, -1), -1)==id ? i+1 : old;
/// Runs iteration for source-inventory-resolver dc find.
fn dc_find(s:ints,g:ints,id:int) -> int =
 id>=0&&id<65536 ? ints_get(s, dc_qi(s)+id, -1)-1 :
 iterate(dc_find_step,ints_get(g, 2, -1),0,s,g,id)-1;
/// Computes updated state for source-inventory-resolver dc index.
fn dc_index(s:ints,q:int,g:ints) -> ints =
 ints_get(s, 5, -1)!=1 ? s : let p=ints_get(s, 2, -1),n=ints_get(g, p+5, -1),root=ints_get(g, p+6, -1),
 id=ints_get(g, p, -1),f=ints_get(g, p+7, -1),end=p+15+11*n,
 dup=(id>=0&&id<65536 ? ints_get(s, dc_qi(s)+id, -1) : iterate(dc_find_step,q,0,s,g,id)) in
 n<1||n>8192||root<1||root>n||end>ints_len(g)||id<2||id>ints_get(g, 6, -1)+1||
 dup!=0||ints_get(g, p+3, -1)!=2||ints_get(g, p+4, -1)!=p+15||
 f<0||f>20||dc_type(ints_get(g, p+8, -1))==0 ? dc_bad(s) :
 let s1=ints_set(ints_set(ints_set(s, dc_q(s)+q, p), 2, end),6,ints_get(s, 6, -1)+n) in
 id>=0&&id<65536 ? ints_set(s1,dc_qi(s)+id,q+1) : s1;
/// Updates state for source-inventory-resolver dc dep owned continue.
fn dc_dep_owned_go(s:ints,t:int,q:int) -> ints =
 ints_get(s, 7, -1)!=1||t!=19&&t!=61&&t!=46||q>=0&&q<dc_qcap(s)&&ints_get(s, dc_qf(s)+q, -1)==1 ? s : ints_set(s,7,0);

/// Computes updated state for source-inventory-resolver dc dep owned.
fn dc_dep_owned(s:ints,j:int,g:ints,p:int) -> ints =
 ints_get(s, 7, -1)!=1 ? s :
 let row=p+15+11*j,t=dc_tag(g,row) in
 t!=19&&t!=61&&t!=46 ? s :
 dc_dep_owned_go(s,t,dc_find(s,g,ints_get(g, row+1, -1)));
/// Returns whether source-inventory-resolver dc byte.
fn dc_byte(x:int) -> bool = x>=0&&x<=255;

/// Computes source-inventory-resolver dc i32.
fn dc_i32(g:ints,p:int) -> int =
 let a=ints_get(g, p, -1),b=ints_get(g, p+1, -1),c=ints_get(g, p+2, -1),d=ints_get(g, p+3, -1) in a+256*b+65536*c+16777216*(d>=128 ? d-256 : d);
/// Returns whether source-inventory-resolver dc bytes.
fn dc_bytes(g:ints,p:int) -> bool = dc_byte(ints_get(g, p, -1))&&dc_byte(ints_get(g, p+1, -1))&&dc_byte(ints_get(g, p+2, -1))&&dc_byte(ints_get(g, p+3, -1));
/// Computes source-inventory-resolver dc td.
fn dc_td(s:ints,i:int) -> int = dc_typeof(s,ints_get(s, i, -1));
/// Validate a packed v3 call reference before any type lookup.
fn dc_call_ref(g:ints,row:int,w:int) -> int =
  (ints_get(g,1,-1)&255)!=3?w:w<0?-1:
  let d=w>>14,c=ints_get(g,row,0)>>8 in d>0&&(c<1||c+d-1>1048576)?-1:w&16383;
/// Use call occurrence metadata only on the actual first mismatch.
fn dc_call_mismatch(s:ints,g:ints,row:int,w:int,wanted:int,ty:int,call:bool) -> ints =
  let z=dc_mismatch(s,wanted,ty) in
  call&&(ints_get(g,1,-1)&255)==3?ints_set(z,1,(w>>14)==0?-1:(ints_get(g,row,0)>>8)+(w>>14)-1):z;
/// Computes updated state for source-inventory-resolver dc arg continue.
fn dc_arg_go(s:ints,g:ints,k:int,loc:int,op:int,callee:int,out:int,ix:int,row:int,w:int) -> ints =
 let n=ints_get(s, dc_loc(s)+ix, -1),ty=dc_typeof(s,n),call=op>=3&&op<=4||op==46,
 wanted=call?(op==3?dc_form(g,callee,k):k==0?(op==4?1:3):dc_form(g,callee,k==1?0:op==4?k:k+1)):(op==5 ? (k==0?2:0) : op>=6&&op<=8 ? (k==0?3:1) : op==28||op==44 ? 5 : op==29||op==45 ? (k==0?5:1) : op==30||op==13||op==14 ? 0 : op==36 ? 6 : op==37 ? (k==0?6:k==1?1:0) : op==38 ? 0 : op>=53&&op<=160||op==173||op==174||op==175 ? (((op==57||op==58||op==59||op==68||op==69||op==70)&&k==1)||(op==70&&k==3) ? 0 : 1) : op>=19&&op<=21 ? 2 : 1) in
 ix<1||ix>=loc||n==0||ty==0 ? dc_bad(s) :
 (wanted!=0&&ty!=wanted)||(op==5&&k==2&&ty!=dc_td(s,out+7))||(op>=13&&op<=14&&k==1&&ty!=dc_td(s,out+6)) ? dc_call_mismatch(s,g,row,w,wanted,ty,call) : ints_set(s,out+6+k,n);

/// Computes updated state for source-inventory-resolver dc arg.
fn dc_arg(s:ints,k:int,g:ints,row:int,loc:int) -> ints = ints_get(s, 5, -1)!=1 ? s :
 let op=ints_get(s,8,-1),call=op>=3&&op<=4||op==46,w=ints_get(g,row+(call?(k<8?3:4):1)+k,-1) in
 dc_arg_go(s,g,k,loc,op,ints_get(s,9,-1),ints_get(s,10,-1),call?dc_call_ref(g,row,w):w,row,w);

/// Updates state for source-inventory-resolver dc base offset.
fn dc_base(s:ints,loc:int,n:int,out:int,op:int,ty:int) -> ints =
 ints_set(ints_set(ints_set(ints_set(s, 4, n), dc_loc(s)+loc, n), out, op), out+1, ty);
/// Updates state for source-inventory-resolver dc byte 42.
fn dc_b42(s:ints,loc:int,n:int,out:int,ec:int) -> ints = dc_s2(dc_base(s,loc,n,out,42,3),out+3,ec,loc);
/// Updates state for source-inventory-resolver dc args done.
fn dc_args_done(s:ints,out:int,op:int) -> ints = ints_get(s, 5, -1)!=1 ? s : op==5 ? ints_set(s,out+1,dc_td(s,out+7)) : op==37||op==38 ? ints_set(s,out+1,dc_td(s,op==38?out+7:out+8)) : s;
/// Updates state for source-inventory-resolver dc regular continue.
fn dc_regular_go(s:ints,g:ints,row:int,loc:int,op:int,n:int,out:int,call:int,id:int,cq:int,cp:int,ar:int,rt:int) -> ints =
 (ar<1&&op!=53&&op!=82&&op!=93&&op!=103&&op!=107&&op!=111&&op!=160)||ar>20||rt==0||(call==1&&((ar>8&&ints_get(g, row+11, -1)!=0)||cq<0||ints_get(s, dc_qf(s)+cq, -1)!=1||ints_get(g, cp+7, -1)!=(op==46?ar+1:ar)||((op==4||op==46)&&(ar<2||dc_form(g,cp,1)!=1||dc_form(g,cp,0)!=rt||(op==46&&(ar>19||dc_form(g,cp,2)!=1)))))) ? dc_bad(s) :
 dc_args_done(iterate(dc_arg,ar,(ints_set(dc_s2((dc_s2(dc_base(s,loc,n,out,op,rt),out+4,call==1?id:0,ar)),8,op,cp),8+2,out)),g,row,loc),out,op);
/// Computes updated state for source-inventory-resolver dc regular prep.
fn dc_regular_prep(s:ints,g:ints,row:int,loc:int,op:int,n:int,id:int,cq:int,cp:int,call:int) -> ints =
 let ar=call==1?ints_get(g, row+2, -1):(op==70||op==87||op==104||op==142||op==144 ? 5 : op==59||op==74||op==92||op==98||op==113||op==120||op==121||op==129||op==143||op==146||op==147||op==148||op==175 ? 4 : op==5||op==7||op==8||op==29||op==37||op==45||op==57||op==58||op==65||op==67||op==68||op==69||op==73||op==77||op==84||op==85||op==86||op==91||op==94||op==99||op==106||op==112||op==119||op==125||op==126||op==127||op==131||op==133||op==134||op==135||op==136||op==139||op==140||op==141||op==150||op==151 ? 3 : op==6||op==12||op==21||op==30||op==31||op==36||op==44||op==55||op==56||op==60||op==64||op==78||op==80||op==81||op==114||op==116||op==123||op==130||op==132||op==145||op==158||op==159||op==173 ? 1 : op>=9&&op<=20||op>=22&&op<=24||op==28||op>=32&&op<=35||op==38||op>=48&&op<=52||op==54||op==61||op==62||op==63||op==66||op==71||op==75||op==76||op==79||op==83||op==88||op==89||op==90||op==95||op==96||op==97||op==100||op==101||op==102||op==105||op==108||op==109||op==110||op==115||op==117||op==118||op==122||op==124||op==128||op==137||op==138||op==149||(op>=152&&op<=157)||op==174 ? 2 : 0),rt=call==1?dc_type(ints_get(g, cp+8, -1)):op==8?3:op==28||op==29?5:op==30?6:op>=13&&op<=21?2:1 in
 dc_regular_go(s,g,row,loc,op,n,(2057+26*(n-1)),call,id,cq,cp,ar,rt);

/// Runs iteration for source-inventory-resolver dc closed step.
fn dc_closed_step(old:int,i:int,s:ints,id:int) -> int = old>=0 ? old : (let at=dc_fn(s)+44*i in ints_get(s, at, -1)==id ? at : -1);
/// Runs iteration for source-inventory-resolver dc ints length call.
fn dc_ints_len_call(s:ints,hd:int) -> int =
 let at=iterate(dc_closed_step,ints_get(s, 3, -1),-1,s,ints_get(s, hd+4, -1)) in
 at>=0&&(let a2=ints_get(s, at+2, -1) in a2==0||(a2==1&&ints_get(s, at+24, -1)==1))&&ints_get(s, at+3, -1)==3 ? (let th=(2057+26*((ints_get(s, at+1, -1))-1)) in ints_get(s, th, -1)==42 ? ints_get(s, th+3, -1) : 0) : 0;


/// Computes source-inventory-resolver dc ints length.
fn dc_ints_len(s:ints,loc:int) -> int =
 let nd=ints_get(s, dc_loc(s)+loc, -1),hd=nd>0?(2057+26*(nd-1)):0 in
 (let op=nd>0?ints_get(s, hd, -1):0 in op==42 ? ints_get(s, hd+3, -1) : op==3 ? dc_ints_len_call(s,hd) : 0);
/// Updates state for source-inventory-resolver dc set 2 slots.
fn dc_s2(s:ints,o:int,a:int,b:int) -> ints = ints_set(ints_set(s, o, a), o+1, b);
/// Updates state for source-inventory-resolver dc set 4 slots.
fn dc_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ints_set((ints_set(dc_s2(s,o,a,b),o+2,c)),o+3,d);
/// Updates state for source-inventory-resolver dc set 5 slots.
fn dc_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints = ints_set(dc_s4(s,o,a,b,c,d),o+4,e);
/// Updates state for source-inventory-resolver dc reg 42 set.
fn dc_r42_s(s:ints,i:int,g:ints,row:int,out:int) -> ints = let v=ints_get(g, row+2+i, -1) in (v>0 ? ints_set(s,out+7+i,ints_get(s, dc_loc(s)+v, -1)) : s);
/// Updates state for source-inventory-resolver dc reg 43 set.
fn dc_r43_s(s:ints,i:int,hb:int,out:int) -> ints = ints_set(s,out+9+i,ints_get(s, hb+8+i, -1));
/// Computes updated state for source-inventory-resolver dc row 43 continue.
fn dc_row_43_go(s:ints,loc:int,n:int,out:int,na:int,nb:int,ha:int,hb:int,la:int,lb:int) -> ints =
 na>0&&ints_get(s, ha, -1)==42&&ints_get(s, ha+3, -1)==1&&ints_get(s, ha+7, -1)>0&&nb>0&&ints_get(s, hb, -1)==42&&ints_get(s, hb+7, -1)>0 ?
   dc_s2(dc_b42(s,loc,n,out,0-1),out+7,nb,ints_get(s, ha+7, -1)) :
 la>=1&&lb>=1&&la+lb<=1024 ?
   dc_b42(s,loc,n,out,la+lb) :
 na<=0||nb<=0||ints_get(s, ha+1, -1)!=3 ? dc_bad(s) :
 ints_get(s, ha, -1)==1&&lb>=1&&lb<=4&&ints_get(s, hb, -1)==42&&ints_get(s, hb+7, -1)>0 ?
   (iterate(dc_r43_s,lb-1,ints_set(dc_s2(dc_b42(s,loc,n,out,lb),out+7,na,ints_get(s, hb+7, -1)),out+12,1),hb,out)) :
 ints_get(s, hb+1, -1)==3 ?
   dc_s2(dc_s2(dc_base(s,loc,n,out,47,3),out+3,0,loc),out+6,na,nb) :
 dc_bad(s);


/// Updates state for source-inventory-resolver dc row mid.
fn dc_row_mid(s:ints,g:ints,p:int,row:int,loc:int,n:int,out:int,t:int,op:int,slot:int) -> ints =
 op==1 ? (slot<0||slot>=ints_get(g, p+7, -1)||dc_form(g,p,slot)==0||dc_form(g,p,slot)!=dc_type(ints_get(g, row+4, -1)) ? dc_bad(s):ints_set(dc_base(s,loc,n,out,op,dc_form(g,p,slot)),out+2,(slot+1))) :
 t==2 ? (!dc_bytes(g,row+3)||!dc_bytes(g,row+7) ? dc_bad(s):(ints_set(ints_set(dc_base(s,loc,n,out,op,1), out+3, (dc_i32(g,row+3))), out+6, (dc_i32(g,row+7))))) :
 (t==40 ? (let r1=ints_get(g, row+1, -1),r2=ints_get(g, row+2, -1) in r1<0||r2<0||r1+r2>ints_get(g, 7, -1) ? dc_bad(s):(ints_set(ints_set(dc_base(s,loc,n,out,op,5), out+3, r1), out+6, r2))) :
 t==41 ? (let r1=ints_get(g, row+1, -1),t4=dc_type(ints_get(g, row+4, -1)),ty=t4!=0?t4:dc_type(r1) in ty==0 ? dc_bad(s):ints_set(dc_base(s,loc,n,out,op,ty),out+3,r1)) :
 (t==30 ? (let r1=ints_get(g, row+1, -1) in r1<0||r1>8192 ? dc_bad(s):dc_s2(dc_base(s,loc,n,out,30,6),out+3,r1,loc)) :
 t==42 ? (let ec=ints_get(g, row+1, -1) in ec<0||ec>8192 ? dc_bad(s) :
 (let __i8_0=dc_b42(s,loc,n,out,ec) in ec<=4 ? iterate(dc_r42_s,ec,__i8_0,g,row,out) : __i8_0)) :
 t==43 ? (let r1=ints_get(g, row+1, -1),r2=ints_get(g, row+2, -1),na=ints_get(s, dc_loc(s)+r1, -1),nb=ints_get(s, dc_loc(s)+r2, -1),ha=na>0?(2057+26*(na-1)):0,hb=nb>0?(2057+26*(nb-1)):0,la=dc_ints_len(s,r1),lb=dc_ints_len(s,r2) in
 dc_row_43_go(s,loc,n,out,na,nb,ha,hb,la,lb)) :
 t==17||t==18 ? ints_set(dc_base(s,loc,n,out,op,2),out+3,t==18?1:0):
 (let call=op>=3&&op<=4||op==46,id=ints_get(g, row+1, -1),cq=call?dc_find(s,g,id):-1,cp=cq>=0&&cq<dc_qcap(s)?ints_get(s, dc_q(s)+cq, -1):0 in
 dc_regular_prep(s,g,row,loc,op,n,id,cq,cp,call?1:0))));

/// Updates state for source-inventory-resolver dc row continue.
fn dc_row_go(s:ints,g:ints,p:int,row:int,loc:int,t:int,op:int,n:int) -> ints =
 t==0 ? ints_set(s,dc_loc(s)+loc,0) : op==0 ? dc_bad(s) : n>dc_ncap(s) ? ints_set(s,0,-203) :
 dc_row_mid(s,g,p,row,loc,n,(2057+26*(n-1)),t,op,ints_get(g, row+1, -1));

/// Computes updated state for source-inventory-resolver dc row.
fn dc_row(s:ints,j:int,g:ints,p:int) -> ints = ints_get(s, 5, -1)!=1?s:
 let row=p+15+11*j,t=dc_tag(g,row) in
 dc_diag_row(dc_row_go(s,g,p,row,j+1,t,(t==1 ? 1 : t==2||t==17||t==18||t==40 ? 2 : t==19 ? 3 : t==61 ? 4 : t==16 ? 5 : t==25 ? 6 : t==26 ? 7 : t==23 ? 8 : t==27 ? 22 : t>=47&&t<=48 ? t-24 : t>=49&&t<=53 ? t-1 : t>=62&&t<=157 ? t-9 : t>=161&&t<=169 ? t-12 : t>=170&&t<=172 ? t-12 : t>=173&&t<=175 ? t : t==160 ? 38 : (t>=28&&t<=30)||t==41||(t>=44&&t<=46) ? t : t==31||t==32 ? t+5 : t>=35&&t<=39 ? t-4 : t==42||t==43 ? 42 : t>=3&&t<=6||t>=13&&t<=15 ? t+6 : t>=7&&t<=10 ? t+8 : t>=11&&t<=12 ? t+2 : 0),ints_get(s, 4, -1)+1),g,row);
/// Updates state for source-inventory-resolver dc signature.
fn dc_signature(s:ints,k:int,g:ints,p:int,at:int) -> ints = ints_get(s, 5, -1)!=1?s:let id=(k+1),ty=dc_form(g,p,k) in
 id<1||id>20||ty==0?dc_bad(s):ints_set(ints_set(s, at+4+k, id), at+24+k, ty);
/// Follow only synthetic effect-sequence rows to the value-producing authored row.
fn dc_return_origin_step(loc:int,i:int,g:ints,p:int) -> int =
  loc<=0 ? loc :
  let row=p+15+11*(loc-1) in
  dc_tag(g,row)==160 ?
    (let next=ints_get(g,row+2,0) in next>0&&next<loc?next:0) : -loc;
/// Return a bounded raw row index, or -1 for legacy/untracked provenance.
fn dc_return_row(g:ints,p:int,root:int) -> int =
  let nr=ints_get(g,p+5,0) in
  (ints_get(g,1,-1)&255)<2||nr<1||nr>8192||root<1||root>nr ? -1 :
  let loc=iterate(dc_return_origin_step,nr,root,g,p) in loc<0?p+15+11*(-loc-1):-1;
/// Computes updated state for source-inventory-resolver dc close.
fn dc_close(s:ints,q:int,p:int,g:ints) -> ints = ints_get(s, 5, -1)!=1?s:
 let n=ints_get(s, 3, -1),root=ints_get(g,p+6,-1),top=ints_get(s,dc_loc(s)+root,-1),rt=dc_type(ints_get(g,p+8,-1)),actual=dc_typeof(s,top),at=dc_fn(s)+44*n,a=ints_get(g,p+7,-1) in
 top<1||rt==0||actual==0?dc_bad(s):
 rt!=actual?dc_diag_row(dc_mismatch(s,rt,actual),g,dc_return_row(g,p,root)):
 ints_set(iterate(dc_signature,a,ints_set(ints_set(dc_s4(s,at,ints_get(g, p, -1),top,a,rt), dc_qf(s)+q, 1), dc_qo(s)+n, q),g,p,at),3,n+1);
/// Updates state for source-inventory-resolver dc ready.
fn dc_ready(s:ints,q:int,p:int,g:ints,n:int) -> ints = ints_get(s, 7, -1)!=1?s:
 dc_close(iterate(dc_row,n,ints_set(s,7,0),g,p),q,p,g);
/// Updates state for source-inventory-resolver dc one.
fn dc_one(s:ints,q:int,g:ints) -> ints = ints_get(s, 5, -1)!=1||ints_get(s, dc_qf(s)+q, -1)==1?s:
 let p=ints_get(s, dc_q(s)+q, -1),n=ints_get(g, p+5, -1) in dc_ready(iterate(dc_dep_owned,n,ints_set(s,7,1),g,p),q,p,g,n);
/// Updates state for source-inventory-resolver dc one rev.
fn dc_one_rev(s:ints,i:int,g:ints) -> ints = dc_one(s,ints_get(g, 2, -1)-1-i,g);
/// Updates state for source-inventory-resolver dc pass.
fn dc_pass(s:ints,k:int,g:ints) -> ints = let n=ints_get(g, 2, -1) in ints_get(s, 5, -1)!=1||ints_get(s, 3, -1)==n?s:((k&1)==0 ? iterate(dc_one,n,s,g) : iterate(dc_one_rev,n,s,g));
/// Updates state for source-inventory-resolver dc copy.
fn dc_copy(s:ints,i:int,to:int) -> ints = ints_set(s,to+i,ints_get(s, dc_fn(s)+i, -1));
/// Computes source-inventory-resolver dc region count.
fn dc_region_count(acc:int,k:int,g:ints,p:int) -> int = let t=dc_form(g,p,k) in t==3 ? (acc<8?acc+1:9) : t!=0?acc:9;
/// Computes source-inventory-resolver dc register mask.
fn dc_reg_mask(a:int,k:int,g:ints,p:int) -> int = dc_form(g,p,k)==3 ? a+(1<<k) : a;
/// Updates state for source-inventory-resolver dc copy pool.
fn dc_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints = ints_set(s,to+i,ints_get(g, from+i, -1));
/// Computes source-inventory-resolver dc pub mode.
fn dc_pub_mode(s:ints,g:ints,p:int,a:int,regions:int,nreg:int) -> int =
 let rt=dc_type(ints_get(g, p+8, -1)),f0=dc_form(g,p,0),rop=ints_get(s, (2057+26*((ints_get(s, dc_loc(s)+ints_get(g, p+6, -1), -1))-1)), -1) in
 regions==0 ? (f0!=3&&rt==3&&(rop==42||rop>=4&&rop<=5||rop==31||rop==47) ? 1 : rt!=3&&(a>=1||rop==30) ? 2 : 0) :
 regions<=8&&regions==nreg ? (f0==3 ? 4 : rt!=3&&a>=2 ? 3 : 0) : 0;
/// Publish the successful typed inventory with a GSIP receipt at word 2047.
fn dc_publish_go(s:ints,g:ints,f:int,n:int,p:int,a:int,regions:int,mode:int,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
  let pl=ints_get(g, 7, -1),psrc=8+15*f+11*ints_get(g, 3, -1),ext=regions>3?5:0,ln=9+26*n+44*f+ext,tot=ln+pl,eb=2057+26*n+44*f in
  ints_get(s, 5, -1)!=1||ints_get(s, 3, -1)!=f||ints_get(g, p, -1)!=ints_get(g, 4, -1)||mode==0||(mode>=3&&mode<=4&&a<1)||a>20||
  dc_type(ints_get(g, p+8, -1))==0||ln>dc_lncap(s)||
  owner<1||owner>4194304||loanA<0||loanA>4194304||
  (loanB<0||loanB>524288||(loanB>0&&loanA==0))||(loanC<0||loanC>524288||(loanC>0&&loanB==0))||(loanD<0||loanD>524288||(loanD>0&&loanC==0))||(loanE<0||loanE>524288||(loanE>0&&loanD==0))||(loanF<0||loanF>524288||(loanF>0&&loanE==0))||(loanG<0||loanG>524288||(loanG>0&&loanF==0)) ? dc_bad(s) :
  let c0=iterate(dc_copy,44*f,s,2057+26*n) in ints_set(dc_s2(dc_s4(dc_s5(iterate(dc_copy_pool,pl,(regions>3 ? dc_s5(c0,eb,loanC,loanD,loanE,loanF,loanG) : c0),g,psrc,eb+ext),2048,61101,n,f,f+((ints_get(g, 1, -1)>>8)<<16),(mode==1 ? 0-1 : mode==2 ? 0-2 :
  mode==3 ? 0-1000-iterate(dc_reg_mask,a<8?a:8,0,g,p) :
  regions>3 ? 0-regions : 0)),2053,owner,loanA,loanB,4*(owner+loanA+loanB+loanC+loanD+loanE+loanF+loanG)),0,1,tot),2047,1346982727);
/// Computes updated state for source-inventory-resolver dc publish.
fn dc_publish(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
  let f=ints_get(g, 2, -1),p=ints_get(s, dc_q(s)+ints_get(s, dc_qo(s)+f-1, -1), -1),a=ints_get(g, p+7, -1),regions=iterate(dc_region_count,a,0,g,p),
  nreg=loanG>0?8:loanF>0?7:loanE>0?6:loanD>0?5:loanC>0?4:loanB>0?3:loanA>0?2:1 in
  dc_publish_go(s,g,f,ints_get(s, 4, -1),p,a,regions,dc_pub_mode(s,g,p,a,regions,nreg),owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);

/// Computes updated state for source-inventory-resolver dc schedule.
fn dc_schedule(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
 ints_get(s, 5, -1)!=1||ints_get(s, 2, -1)+ints_get(g, 7, -1)!=ints_len(g)||ints_get(s, 6, -1)!=ints_get(g, 3, -1)?dc_bad(s):
 dc_publish(iterate(dc_pass,ints_get(g, 2, -1),s,g),g,owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);
/// Computes updated state for source-inventory-resolver gs source inventory typed.
fn gs_source_inventory_typed(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
 let f=ints_get(g, 2, -1),n=ints_get(g, 3, -1),pl=ints_get(g, 7, -1) in
 (ints_len(s)!=1048576&&ints_len(s)!=2097152&&ints_len(s)!=4194304)||ints_len(g)<34||ints_len(g)>dc_gcap(s)||
 ints_get(g, 0, -1)!=61423||((ints_get(g,1,-1)&255)<1||(ints_get(g,1,-1)&255)>3)||(ints_get(g, 1, -1)>>8)<0||(ints_get(g, 1, -1)>>8)>16383||ints_get(g, 5, -1)!=ints_len(g)||ints_get(g, 6, -1)<1||
 pl>dc_plcap(s) ? ints_set(s,0,-201) : f>dc_qcap(s) ? ints_set(s,0,-202) : n>dc_ncap(s) ? ints_set(s,0,-203) :
 pl<0||f<1||n<1||8+15*f+11*n+pl!=ints_len(g)?
 ints_set(s,0,0):
 dc_schedule(iterate(dc_index,f,dc_init(s,g,f),g),g,owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);
