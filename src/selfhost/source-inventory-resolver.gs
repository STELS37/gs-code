// Native source inventory (61423) to typed record graph (61101).
// Explicit physical region geometry is supplied separately from authored source.
fn arena_get_or_neg1(s:ints, i:int) -> int = ints_get(s, i, -1);
fn arena_set2(s:ints, a:int, b:int, c:int, d:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(ints_set(s, a, b), c, d);
fn dc_bad(s:ints) -> ints = ints_set(s,5,0);
fn dc_type(t:int) -> int = t==4 ? 3 : (t>=1&&t<=2)||(t>=5&&t<=6) ? t : 0;
fn dc_form(g:ints,p:int,k:int) -> int =
 let w=arena_get_or_neg1(g,p+9+(k%6)),sh=3*(k/6) in
 w<0?0:dc_type((w>>sh)&7);
fn dc_typeof(s:ints,n:int) -> int = n>0&&n<=arena_get_or_neg1(s,4) ? arena_get_or_neg1(s,(2057+26*(n-1))+1) : 0;
fn dc_zero_flag(s:ints,i:int) -> ints = ints_set(s,971024+i,0);
fn dc_zero_id(s:ints,i:int) -> ints = ints_set(s,973072+i,0);
fn dc_init(s:ints,g:ints,f:int) -> ints =
 let mx=arena_get_or_neg1(g,6)+2,id_lim=mx<65536 ? mx : 65536 in
 iterate(dc_zero_id,id_lim,iterate(dc_zero_flag,f,ints_set(dc_s5(s,2,8,0,0,1,0),7,0)));
fn dc_find_step(old:int,i:int,s:ints,g:ints,id:int) -> int =
 arena_get_or_neg1(g,arena_get_or_neg1(s,970000+i))==id ? i+1 : old;
fn dc_find(s:ints,g:ints,id:int) -> int =
 id>=0&&id<65536 ? arena_get_or_neg1(s,973072+id)-1 :
 iterate(dc_find_step,arena_get_or_neg1(g,2),0,s,g,id)-1;
fn dc_index(s:ints,q:int,g:ints) -> ints =
 arena_get_or_neg1(s,5)!=1 ? s : let p=arena_get_or_neg1(s,2),n=arena_get_or_neg1(g,p+5),root=arena_get_or_neg1(g,p+6),
 id=arena_get_or_neg1(g,p),f=arena_get_or_neg1(g,p+7),end=p+15+11*n,
 dup=(id>=0&&id<65536 ? arena_get_or_neg1(s,973072+id) : iterate(dc_find_step,q,0,s,g,id)) in
 n<1||n>4096||root<1||root>n||end>ints_len(g)||id<2||id>arena_get_or_neg1(g,6)+1||
 dup!=0||arena_get_or_neg1(g,p+3)!=2||arena_get_or_neg1(g,p+4)!=p+15||
 f<0||f>20||dc_type(arena_get_or_neg1(g,p+8))==0 ? dc_bad(s) :
 let s1=ints_set(arena_set2(s,970000+q,p,2,end),6,arena_get_or_neg1(s,6)+n) in
 id>=0&&id<65536 ? ints_set(s1,973072+id,q+1) : s1;
fn dc_dep_owned_go(s:ints,t:int,q:int) -> ints =
 arena_get_or_neg1(s,7)!=1||t!=19&&t!=61&&t!=46||q>=0&&q<1024&&arena_get_or_neg1(s,971024+q)==1 ? s : ints_set(s,7,0);

fn dc_dep_owned(s:ints,j:int,g:ints,p:int) -> ints =
 arena_get_or_neg1(s,7)!=1 ? s :
 let row=p+15+11*j,t=arena_get_or_neg1(g,row) in
 t!=19&&t!=61&&t!=46 ? s :
 dc_dep_owned_go(s,t,dc_find(s,g,arena_get_or_neg1(g,row+1)));
fn dc_byte(x:int) -> bool = x>=0&&x<=255;

fn dc_i32(g:ints,p:int) -> int =
 let a=arena_get_or_neg1(g,p),b=arena_get_or_neg1(g,p+1),c=arena_get_or_neg1(g,p+2),d=arena_get_or_neg1(g,p+3) in a+256*b+65536*c+16777216*(d>=128 ? d-256 : d);
fn dc_bytes(g:ints,p:int) -> bool = dc_byte(arena_get_or_neg1(g,p))&&dc_byte(arena_get_or_neg1(g,p+1))&&dc_byte(arena_get_or_neg1(g,p+2))&&dc_byte(arena_get_or_neg1(g,p+3));
fn dc_td(s:ints,i:int) -> int = dc_typeof(s,arena_get_or_neg1(s,i));
fn dc_arg_go(s:ints,g:ints,k:int,loc:int,op:int,callee:int,out:int,ix:int) -> ints =
 let n=arena_get_or_neg1(s,880000+ix),ty=dc_typeof(s,n),call=op>=3&&op<=4||op==46,
 wanted=call?(op==3?dc_form(g,callee,k):k==0?(op==4?1:3):dc_form(g,callee,k==1?0:op==4?k:k+1)):(op==5 ? (k==0?2:0) : op>=6&&op<=8 ? (k==0?3:1) : op==28||op==44 ? 5 : op==29||op==45 ? (k==0?5:1) : op==30||op==13||op==14 ? 0 : op==36 ? 6 : op==37 ? (k==0?6:k==1?1:0) : op>=53&&op<=137 ? (((op==57||op==58||op==59||op==68||op==69||op==70)&&k==1)||(op==70&&k==3) ? 0 : 1) : op>=19&&op<=21 ? 2 : 1) in
 ix<1||ix>=loc||n==0||ty==0||(wanted!=0&&ty!=wanted)||(op==5&&k==2&&ty!=dc_td(s,out+7))||(op>=13&&op<=14&&k==1&&ty!=dc_td(s,out+6)) ? dc_bad(s):ints_set(s,out+6+k,n);

fn dc_arg(s:ints,k:int,g:ints,row:int,loc:int) -> ints = arena_get_or_neg1(s,5)!=1 ? s :
 let op=arena_get_or_neg1(s,8),call=op>=3&&op<=4||op==46 in
 dc_arg_go(s,g,k,loc,op,arena_get_or_neg1(s,9),arena_get_or_neg1(s,10),arena_get_or_neg1(g,row+(call?(k<8?3:4):1)+k));

fn dc_base(s:ints,loc:int,n:int,out:int,op:int,ty:int) -> ints =
 arena_set2(arena_set2(s,4,n,880000+loc,n),out,op,out+1,ty);
fn dc_b42(s:ints,loc:int,n:int,out:int,ec:int) -> ints = dc_s2(dc_base(s,loc,n,out,42,3),out+3,ec,loc);
fn dc_args_done(s:ints,out:int,op:int) -> ints = arena_get_or_neg1(s,5)!=1 ? s : op==5 ? ints_set(s,out+1,dc_td(s,out+7)) : op==37 ? ints_set(s,out+1,dc_td(s,out+8)) : s;
fn dc_regular_go(s:ints,g:ints,row:int,loc:int,op:int,n:int,out:int,call:int,id:int,cq:int,cp:int,ar:int,rt:int) -> ints =
 (ar<1&&op!=53&&op!=82&&op!=93&&op!=103&&op!=107&&op!=111)||ar>20||rt==0||(call==1&&((ar>8&&arena_get_or_neg1(g,row+11)!=0)||cq<0||arena_get_or_neg1(s,971024+cq)!=1||arena_get_or_neg1(g,cp+7)!=(op==46?ar+1:ar)||((op==4||op==46)&&(ar<2||dc_form(g,cp,1)!=1||dc_form(g,cp,0)!=rt||(op==46&&(ar>19||dc_form(g,cp,2)!=1)))))) ? dc_bad(s) :
 dc_args_done(iterate(dc_arg,ar,(ints_set(dc_s2((dc_s2(dc_base(s,loc,n,out,op,rt),out+4,call==1?id:0,ar)),8,op,cp),8+2,out)),g,row,loc),out,op);
fn dc_regular_prep(s:ints,g:ints,row:int,loc:int,op:int,n:int,id:int,cq:int,cp:int,call:int) -> ints =
 let ar=call==1?arena_get_or_neg1(g,row+2):(op==70||op==87||op==104 ? 5 : op==59||op==74||op==92||op==98||op==113||op==120||op==121||op==129 ? 4 : op==5||op==7||op==8||op==29||op==37||op==45||op==57||op==58||op==65||op==67||op==68||op==69||op==73||op==77||op==84||op==85||op==86||op==91||op==94||op==99||op==106||op==112||op==119||op==125||op==126||op==127||op==131||op==133||op==134||op==135||op==136 ? 3 : op==6||op==12||op==21||op==30||op==31||op==36||op==44||op==55||op==56||op==60||op==64||op==78||op==80||op==81||op==114||op==116||op==123||op==130||op==132 ? 1 : op>=9&&op<=20||op>=22&&op<=24||op==28||op>=32&&op<=35||op>=48&&op<=52||op==54||op==61||op==62||op==63||op==66||op==71||op==75||op==76||op==79||op==83||op==88||op==89||op==90||op==95||op==96||op==97||op==100||op==101||op==102||op==105||op==108||op==109||op==110||op==115||op==117||op==118||op==122||op==124||op==128||op==137 ? 2 : 0),rt=call==1?dc_type(arena_get_or_neg1(g,cp+8)):op==8?3:op==28||op==29?5:op==30?6:op>=13&&op<=21?2:1 in
 dc_regular_go(s,g,row,loc,op,n,(2057+26*(n-1)),call,id,cq,cp,ar,rt);

fn dc_closed_step(old:int,i:int,s:ints,id:int) -> int = old>=0 ? old : (let at=920000+44*i in arena_get_or_neg1(s,at)==id ? at : -1);
fn dc_ints_len_call(s:ints,hd:int) -> int =
 let cid=arena_get_or_neg1(s,hd+4),
 q=(cid>=0&&cid<65536 ? arena_get_or_neg1(s,973072+cid)-1 : -1),
 at=(q>=0&&q<1024&&arena_get_or_neg1(s,971024+q)==1 ? 920000+44*(arena_get_or_neg1(s,1038608+q)-1) : iterate(dc_closed_step,arena_get_or_neg1(s,3),-1,s,cid)) in
 at>=0&&(let a2=arena_get_or_neg1(s,at+2) in a2==0||(a2==1&&arena_get_or_neg1(s,at+24)==1))&&arena_get_or_neg1(s,at+3)==3 ? (let th=(2057+26*((arena_get_or_neg1(s,at+1))-1)) in arena_get_or_neg1(s,th)==42 ? arena_get_or_neg1(s,th+3) : 0) : 0;


fn dc_ints_len(s:ints,loc:int) -> int =
 let nd=arena_get_or_neg1(s,880000+loc),hd=nd>0?(2057+26*(nd-1)):0 in
 (let op=nd>0?arena_get_or_neg1(s,hd):0 in op==42 ? arena_get_or_neg1(s,hd+3) : op==3 ? dc_ints_len_call(s,hd) : 0);
fn dc_s2(s:ints,o:int,a:int,b:int) -> ints = arena_set2(s,o,a,o+1,b);
fn dc_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ints_set((ints_set(dc_s2(s,o,a,b),o+2,c)),o+3,d);
fn dc_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints = ints_set(dc_s4(s,o,a,b,c,d),o+4,e);
fn dc_r42_s(s:ints,i:int,g:ints,row:int,out:int) -> ints = let v=arena_get_or_neg1(g,row+2+i) in (v>0 ? ints_set(s,out+7+i,arena_get_or_neg1(s,880000+v)) : s);
fn dc_r43_s(s:ints,i:int,hb:int,out:int) -> ints = ints_set(s,out+9+i,arena_get_or_neg1(s,hb+8+i));
fn dc_row_43_go(s:ints,loc:int,n:int,out:int,na:int,nb:int,ha:int,hb:int,la:int,lb:int) -> ints =
 na>0&&arena_get_or_neg1(s,ha)==42&&arena_get_or_neg1(s,ha+3)==1&&arena_get_or_neg1(s,ha+7)>0&&nb>0&&arena_get_or_neg1(s,hb)==42&&arena_get_or_neg1(s,hb+7)>0 ?
   dc_s2(dc_b42(s,loc,n,out,0-1),out+7,nb,arena_get_or_neg1(s,ha+7)) :
 la>=1&&lb>=1&&la+lb<=1024 ?
   dc_b42(s,loc,n,out,la+lb) :
 na<=0||nb<=0||arena_get_or_neg1(s,ha+1)!=3 ? dc_bad(s) :
 arena_get_or_neg1(s,ha)==1&&lb>=1&&lb<=4&&arena_get_or_neg1(s,hb)==42&&arena_get_or_neg1(s,hb+7)>0 ?
   (iterate(dc_r43_s,lb-1,ints_set(dc_s2(dc_b42(s,loc,n,out,lb),out+7,na,arena_get_or_neg1(s,hb+7)),out+12,1),hb,out)) :
 arena_get_or_neg1(s,hb+1)==3 ?
   dc_s2(dc_s2(dc_base(s,loc,n,out,47,3),out+3,0,loc),out+6,na,nb) :
 dc_bad(s);


fn dc_row_mid(s:ints,g:ints,p:int,row:int,loc:int,n:int,out:int,t:int,op:int,slot:int) -> ints =
 op==1 ? (slot<0||slot>=arena_get_or_neg1(g,p+7)||dc_form(g,p,slot)==0||dc_form(g,p,slot)!=dc_type(arena_get_or_neg1(g,row+4)) ? dc_bad(s):ints_set(dc_base(s,loc,n,out,op,dc_form(g,p,slot)),out+2,(slot+1))) :
 t==2 ? (!dc_bytes(g,row+3)||!dc_bytes(g,row+7) ? dc_bad(s):(arena_set2(dc_base(s,loc,n,out,op,1),out+3,(dc_i32(g,row+3)),out+6,(dc_i32(g,row+7))))) :
 (t==40 ? (let r1=arena_get_or_neg1(g,row+1),r2=arena_get_or_neg1(g,row+2) in r1<0||r2<0||r1+r2>arena_get_or_neg1(g,7) ? dc_bad(s):(arena_set2(dc_base(s,loc,n,out,op,5),out+3,r1,out+6,r2))) :
 t==41 ? (let r1=arena_get_or_neg1(g,row+1),t4=dc_type(arena_get_or_neg1(g,row+4)),ty=t4!=0?t4:dc_type(r1) in ty==0 ? dc_bad(s):ints_set(dc_base(s,loc,n,out,op,ty),out+3,r1)) :
 (t==30 ? (let r1=arena_get_or_neg1(g,row+1) in r1<0||r1>4096 ? dc_bad(s):dc_s2(dc_base(s,loc,n,out,30,6),out+3,r1,loc)) :
 t==42 ? (let ec=arena_get_or_neg1(g,row+1) in ec<0||ec>4096 ? dc_bad(s) :
 (let __i8_0=dc_b42(s,loc,n,out,ec) in ec<=4 ? iterate(dc_r42_s,ec,__i8_0,g,row,out) : __i8_0)) :
 t==43 ? (let r1=arena_get_or_neg1(g,row+1),r2=arena_get_or_neg1(g,row+2),na=arena_get_or_neg1(s,880000+r1),nb=arena_get_or_neg1(s,880000+r2),ha=na>0?(2057+26*(na-1)):0,hb=nb>0?(2057+26*(nb-1)):0,la=dc_ints_len(s,r1),lb=dc_ints_len(s,r2) in
 dc_row_43_go(s,loc,n,out,na,nb,ha,hb,la,lb)) :
 t==17||t==18 ? ints_set(dc_base(s,loc,n,out,op,2),out+3,t==18?1:0):
 (let call=op>=3&&op<=4||op==46,id=arena_get_or_neg1(g,row+1),cq=call?dc_find(s,g,id):-1,cp=cq>=0&&cq<1024?arena_get_or_neg1(s,970000+cq):0 in
 dc_regular_prep(s,g,row,loc,op,n,id,cq,cp,call?1:0))));

fn dc_row_go(s:ints,g:ints,p:int,row:int,loc:int,t:int,op:int,n:int) -> ints =
 t==0 ? ints_set(s,880000+loc,0) : op==0||n>28500 ? dc_bad(s):
 dc_row_mid(s,g,p,row,loc,n,(2057+26*(n-1)),t,op,arena_get_or_neg1(g,row+1));

fn dc_row(s:ints,j:int,g:ints,p:int) -> ints = arena_get_or_neg1(s,5)!=1?s:
 let row=p+15+11*j,t=arena_get_or_neg1(g,row) in
 dc_row_go(s,g,p,row,j+1,t,(t==1 ? 1 : t==2||t==17||t==18||t==40 ? 2 : t==19 ? 3 : t==61 ? 4 : t==16 ? 5 : t==25 ? 6 : t==26 ? 7 : t==23 ? 8 : t==27 ? 22 : t>=47&&t<=48 ? t-24 : t>=49&&t<=53 ? t-1 : t>=62&&t<=146 ? t-9 : (t>=28&&t<=30)||t==41||(t>=44&&t<=46) ? t : t==31||t==32 ? t+5 : t>=35&&t<=39 ? t-4 : t==42||t==43 ? 42 : t>=3&&t<=6||t>=13&&t<=15 ? t+6 : t>=7&&t<=10 ? t+8 : t>=11&&t<=12 ? t+2 : 0),arena_get_or_neg1(s,4)+1);
fn dc_signature(s:ints,k:int,g:ints,p:int,at:int) -> ints = arena_get_or_neg1(s,5)!=1?s:let id=(k+1),ty=dc_form(g,p,k) in
 id<1||id>20||ty==0?dc_bad(s):arena_set2(s,at+4+k,id,at+24+k,ty);
fn dc_close(s:ints,q:int,p:int,g:ints) -> ints = arena_get_or_neg1(s,5)!=1?s:
 let n=arena_get_or_neg1(s,3),top=arena_get_or_neg1(s,880000+arena_get_or_neg1(g,p+6)),rt=dc_type(arena_get_or_neg1(g,p+8)),at=920000+44*n,a=arena_get_or_neg1(g,p+7) in
 top<1||rt!=dc_typeof(s,top)?dc_bad(s):
 ints_set(iterate(dc_signature,a,ints_set(arena_set2(dc_s4(s,at,arena_get_or_neg1(g,p),top,a,rt),971024+q,1,972048+n,q),1038608+q,n+1),g,p,at),3,n+1);
fn dc_ready(s:ints,q:int,p:int,g:ints,n:int) -> ints = arena_get_or_neg1(s,7)!=1?s:
 dc_close(iterate(dc_row,n,ints_set(s,7,0),g,p),q,p,g);
fn dc_one(s:ints,q:int,g:ints) -> ints = arena_get_or_neg1(s,5)!=1||arena_get_or_neg1(s,971024+q)==1?s:
 let p=arena_get_or_neg1(s,970000+q),n=arena_get_or_neg1(g,p+5) in dc_ready(iterate(dc_dep_owned,n,ints_set(s,7,1),g,p),q,p,g,n);
fn dc_pass(s:ints,k:int,g:ints) -> ints = let n=arena_get_or_neg1(g,2) in arena_get_or_neg1(s,5)!=1||arena_get_or_neg1(s,3)==n?s:iterate(dc_one,n,s,g);
fn dc_copy(s:ints,i:int,to:int) -> ints = ints_set(s,to+i,arena_get_or_neg1(s,920000+i));
fn dc_region_count(acc:int,k:int,g:ints,p:int) -> int = let t=dc_form(g,p,k) in t==3 ? (acc<8?acc+1:9) : t!=0?acc:9;
fn dc_reg_mask(a:int,k:int,g:ints,p:int) -> int = dc_form(g,p,k)==3 ? a+(1<<k) : a;
fn dc_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints = ints_set(s,to+i,arena_get_or_neg1(g,from+i));
fn dc_pub_mode(s:ints,g:ints,p:int,a:int,regions:int,nreg:int) -> int =
 let rt=dc_type(arena_get_or_neg1(g,p+8)),f0=dc_form(g,p,0),rop=arena_get_or_neg1(s,(2057+26*((arena_get_or_neg1(s,880000+arena_get_or_neg1(g,p+6)))-1))) in
 regions==0 ? (f0!=3&&rt==3&&(rop==42||rop>=4&&rop<=5||rop==31||rop==47) ? 1 : rt!=3&&(a>=1||rop==30) ? 2 : 0) :
 regions<=8&&regions==nreg ? (f0==3 ? 4 : rt!=3&&a>=2 ? 3 : 0) : 0;
fn dc_publish_go(s:ints,g:ints,f:int,n:int,p:int,a:int,regions:int,mode:int,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
  let pl=arena_get_or_neg1(g,7),psrc=8+15*f+11*arena_get_or_neg1(g,3),ext=regions>3?5:0,ln=9+26*n+44*f+ext,tot=ln+pl,eb=2057+26*n+44*f in
  arena_get_or_neg1(s,5)!=1||arena_get_or_neg1(s,3)!=f||arena_get_or_neg1(g,p)!=arena_get_or_neg1(g,4)||mode==0||(mode>=3&&mode<=4&&a<1)||a>20||
  dc_type(arena_get_or_neg1(g,p+8))==0||ln>760000||
  owner<1||owner>2097152||loanA<0||loanA>2097152||
  (loanB<0||loanB>524288||(loanB>0&&loanA==0))||(loanC<0||loanC>524288||(loanC>0&&loanB==0))||(loanD<0||loanD>524288||(loanD>0&&loanC==0))||(loanE<0||loanE>524288||(loanE>0&&loanD==0))||(loanF<0||loanF>524288||(loanF>0&&loanE==0))||(loanG<0||loanG>524288||(loanG>0&&loanF==0)) ? dc_bad(s) :
  let c0=iterate(dc_copy,44*f,s,2057+26*n) in dc_s2(dc_s4(dc_s5(iterate(dc_copy_pool,pl,(regions>3 ? dc_s5(c0,eb,loanC,loanD,loanE,loanF,loanG) : c0),g,psrc,eb+ext),2048,61101,n,f,f+((arena_get_or_neg1(g,1)>>8)<<12),(mode==1 ? 0-1 : mode==2 ? 0-2 :
  mode==3 ? 0-1000-iterate(dc_reg_mask,a<8?a:8,0,g,p) :
  regions>3 ? 0-regions : 0)),2053,owner,loanA,loanB,4*(owner+loanA+loanB+loanC+loanD+loanE+loanF+loanG)),0,1,tot);
fn dc_publish(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
  let f=arena_get_or_neg1(g,2),p=arena_get_or_neg1(s,970000+arena_get_or_neg1(s,972048+f-1)),a=arena_get_or_neg1(g,p+7),regions=iterate(dc_region_count,a,0,g,p),
  nreg=loanG>0?8:loanF>0?7:loanE>0?6:loanD>0?5:loanC>0?4:loanB>0?3:loanA>0?2:1 in
  dc_publish_go(s,g,f,arena_get_or_neg1(s,4),p,a,regions,dc_pub_mode(s,g,p,a,regions,nreg),owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);

fn dc_schedule(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
 arena_get_or_neg1(s,5)!=1||arena_get_or_neg1(s,2)+arena_get_or_neg1(g,7)!=ints_len(g)||arena_get_or_neg1(s,6)!=arena_get_or_neg1(g,3)?dc_bad(s):
 dc_publish(iterate(dc_pass,arena_get_or_neg1(g,2),s,g),g,owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);
fn gs_source_inventory_typed(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
 let f=arena_get_or_neg1(g,2),n=arena_get_or_neg1(g,3),pl=arena_get_or_neg1(g,7) in
 ints_len(s)!=1048576||ints_len(g)<34||ints_len(g)>524288||
 arena_get_or_neg1(g,0)!=61423||(arena_get_or_neg1(g,1)&255)!=1||(arena_get_or_neg1(g,1)>>8)<0||(arena_get_or_neg1(g,1)>>8)>16383||arena_get_or_neg1(g,5)!=ints_len(g)||arena_get_or_neg1(g,6)<1||
 pl<0||pl>131072||f<1||f>1024||n<1||n>28500||8+15*f+11*n+pl!=ints_len(g)?
 ints_set(s,0,0):
 dc_schedule(iterate(dc_index,f,dc_init(s,g,f),g),g,owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);
