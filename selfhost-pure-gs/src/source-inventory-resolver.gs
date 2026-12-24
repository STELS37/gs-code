// Native source inventory (61423) to typed record graph (61101).
// Explicit physical region geometry is supplied separately from authored source.
fn dc_g(g:ints,i:int) -> int = ints_get(g,i,-1);
fn dc_bad(s:ints) -> ints = ints_set(s,5,0);
fn dc_type(t:int) -> int = t==4 ? 3 : t==1||t==2||t==5||t==6 ? t : 0;
fn dc_name(g:ints,p:int,k:int) -> int = k+1;
fn dc_form_go(k:int,q2:int,w1:int,hi:int) -> int =
 dc_type(k<6?w1-8*hi:k<12?hi:q2);

fn dc_form(g:ints,p:int,k:int) -> int =
 let w=dc_g(g,p+9+(k<6?k:k<12?k-6:k-12)),
     q2=w>=384?6:w>=320?5:w>=256?4:w>=128?2:w>=64?1:0,
     w1=w-64*q2 in
 dc_form_go(k,q2,w1,w1>=48?6:w1>=40?5:w1>=32?4:w1>=16?2:w1>=8?1:0);
fn dc_op(t:int) -> int = t==1 ? 1 : t==2||t==17||t==18||t==40 ? 2 : t==19 ? 3 : t==61 ? 4 : t==16 ? 5 : t==25 ? 6 : t==26 ? 7 : t==23 ? 8 : t==27 ? 22 : t==28||t==29||t==30||t==41||t==44||t==45||t==46 ? t : t==31||t==32 ? t+5 : t>=35&&t<=39 ? t-4 : t==42||t==43 ? 42 : t>=3&&t<=6||t>=13&&t<=15 ? t+6 : t>=7&&t<=10 ? t+8 : t>=11&&t<=12 ? t+2 : 0;
fn dc_argc(op:int) -> int = op==5||op==7||op==8||op==29||op==37||op==45 ? 3 : op==6||op==12||op==21||op==30||op==31||op==36||op==44 ? 1 : op>=9&&op<=20||op==22||op==28||op>=32&&op<=35 ? 2 : 0;
fn dc_head(n:int) -> int = 2057+26*(n-1);
fn dc_typeof(s:ints,n:int) -> int = n>0&&n<=dc_g(s,4) ? dc_g(s,dc_head(n)+1) : 0;
fn dc_zero(s:ints,i:int) -> ints = dc_set2(dc_set2(s,i,0,i+262144,0),i+524288,0,i+786432,0);
fn dc_find_step(old:int,i:int,s:ints,g:ints,id:int) -> int =
 dc_g(g,dc_g(s,950000+i))==id ? i+1 : old;
fn dc_find(s:ints,g:ints,id:int) -> int =
 iterate(dc_find_step,dc_g(g,2),0,s,g,id)-1;
fn dc_index(s:ints,q:int,g:ints) -> ints =
 dc_g(s,5)!=1 ? s : let p=dc_g(s,2),n=dc_g(g,p+5),root=dc_g(g,p+6),
 id=dc_g(g,p),f=dc_g(g,p+7),end=p+15+11*n in
 n<1||n>4096||root<1||root>n||end>ints_len(g)||id<2||id>dc_g(g,6)+1||
 iterate(dc_find_step,q,0,s,g,id)!=0||dc_g(g,p+3)!=2||dc_g(g,p+4)!=p+15||
 f<0||f>20||dc_type(dc_g(g,p+8))==0 ? dc_bad(s) :
 ints_set(dc_set2(s,950000+q,p,2,end),6,dc_g(s,6)+n);
fn dc_dep_owned_go(s:ints,t:int,q:int) -> ints =
 dc_g(s,7)!=1||t!=19&&t!=61&&t!=46||q>=0&&q<512&&dc_g(s,950512+q)==1 ? s : ints_set(s,7,0);

fn dc_dep_owned(s:ints,j:int,g:ints,p:int) -> ints =
 let row=p+15+11*j in
 dc_dep_owned_go(s,dc_g(g,row),dc_find(s,g,dc_g(g,row+1)));
fn dc_byte(x:int) -> bool = x>=0&&x<=255;
fn dc_i32_go(a:int,b:int,c:int,d:int) -> int =
 a+256*b+65536*c+16777216*(d>=128 ? d-256 : d);

fn dc_i32(g:ints,p:int) -> int =
 dc_i32_go(dc_g(g,p),dc_g(g,p+1),dc_g(g,p+2),dc_g(g,p+3));
fn dc_bytes(g:ints,p:int) -> bool = dc_byte(dc_g(g,p))&&dc_byte(dc_g(g,p+1))&&dc_byte(dc_g(g,p+2))&&dc_byte(dc_g(g,p+3));
fn dc_expected(op:int,k:int) -> int = op==5 ? (k==0?2:0) : op==6||op==7||op==8 ? (k==0?3:1) : op==28||op==44 ? 5 : op==29||op==45 ? (k==0?5:1) : op==30||op==13||op==14 ? 0 : op==36 ? 6 : op==37 ? (k==0?6:k==1?1:0) : op>=19&&op<=21 ? 2 : 1;
fn dc_td(s:ints,i:int) -> int = dc_typeof(s,dc_g(s,i));
fn dc_arg_go(s:ints,g:ints,k:int,loc:int,op:int,callee:int,out:int,ix:int) -> ints =
 let n=dc_g(s,880000+ix),ty=dc_typeof(s,n),call=op==3||op==4||op==46,
 wanted=call?(op==4&&k==0?1:op==46&&k==0?3:dc_form(g,callee,(op==4||op==46)&&k==1?0:op==46?k+1:k)):dc_expected(op,k) in
 ix<1||ix>=loc||n==0||ty==0||(wanted!=0&&ty!=wanted)||(op==5&&k==2&&ty!=dc_td(s,out+7))||((op==13||op==14)&&k==1&&ty!=dc_td(s,out+6)) ? dc_bad(s):ints_set(s,out+6+k,n);

fn dc_arg(s:ints,k:int,g:ints,row:int,loc:int) -> ints = dc_g(s,5)!=1 ? s :
 let op=dc_g(s,8),call=op==3||op==4||op==46 in
 dc_arg_go(s,g,k,loc,op,dc_g(s,9),dc_g(s,10),dc_g(g,row+(call?(k<8?3:4):1)+k));

fn dc_base(s:ints,loc:int,n:int,out:int,op:int,ty:int) -> ints =
 dc_set2(dc_set2(s,4,n,880000+loc,n),out,op,out+1,ty);
fn dc_b42(s:ints,loc:int,n:int,out:int,ec:int) -> ints = dc_s2(dc_base(s,loc,n,out,42,3),out+3,ec,loc);
fn dc_b2(s:ints,loc:int,n:int,out:int,op:int,ty:int,a:int,b:int) -> ints = dc_set2(dc_base(s,loc,n,out,op,ty),out+3,a,out+6,b);
fn dc_args_done(s:ints,out:int,op:int) -> ints = dc_g(s,5)!=1 ? s : op==5 ? ints_set(s,out+1,dc_td(s,out+7)) : op==37 ? ints_set(s,out+1,dc_td(s,out+8)) : s;
fn dc_regular_go(s:ints,g:ints,row:int,loc:int,op:int,n:int,out:int,call:int,id:int,cq:int,cp:int,ar:int,rt:int) -> ints =
 ar<1||ar>20||rt==0||call==1&&ar>8&&dc_g(g,row+11)!=0||call==1&&(cq<0||dc_g(s,950512+cq)!=1||dc_g(g,cp+7)!=(op==46?ar+1:ar))||op==4&&(ar<2||dc_form(g,cp,1)!=1||dc_form(g,cp,0)!=rt)||op==46&&(ar<2||ar>19||dc_form(g,cp,0)!=rt||dc_form(g,cp,1)!=1||dc_form(g,cp,2)!=1) ? dc_bad(s) :
 dc_args_done(iterate(dc_arg,ar,dc_s3(dc_s2(dc_base(s,loc,n,out,op,rt),out+4,call==1?id:0,ar),8,op,cp,out),g,row,loc),out,op);
fn dc_regular_prep(s:ints,g:ints,row:int,loc:int,op:int,n:int,id:int,cq:int,cp:int,call:int) -> ints =
 let ar=call==1?dc_g(g,row+2):dc_argc(op),rt=call==1?dc_type(dc_g(g,cp+8)):op==8?3:op==28||op==29?5:op==30?6:op>=13&&op<=21?2:1 in
 dc_regular_go(s,g,row,loc,op,n,dc_head(n),call,id,cq,cp,ar,rt);

fn dc_regular(s:ints,g:ints,row:int,loc:int,op:int,n:int) -> ints =
 let call=op==3||op==4||op==46,id=dc_g(g,row+1),cq=dc_find(s,g,id),cp=cq>=0&&cq<512?dc_g(s,950000+cq):0 in
 dc_regular_prep(s,g,row,loc,op,n,id,cq,cp,call?1:0);
fn dc_closed_step(old:int,i:int,s:ints,id:int) -> int = old>=0 ? old : (let at=920000+44*i in dc_g(s,at)==id ? at : -1);
fn dc_ints_len_call(s:ints,hd:int) -> int =
 let at=iterate(dc_closed_step,dc_g(s,3),-1,s,dc_g(s,hd+4)) in
 at>=0&&(dc_g(s,at+2)==0||(dc_g(s,at+2)==1&&dc_g(s,at+24)==1))&&dc_g(s,at+3)==3 ? (let th=dc_head(dc_g(s,at+1)) in dc_g(s,th)==42 ? dc_g(s,th+3) : 0) : 0;

fn dc_ints_len_go(s:ints,hd:int,op:int) -> int =
 op==42 ? dc_g(s,hd+3) : op==3 ? dc_ints_len_call(s,hd) : 0;

fn dc_ints_len(s:ints,loc:int) -> int =
 let nd=dc_g(s,880000+loc),hd=nd>0?dc_head(nd):0 in
 dc_ints_len_go(s,hd,nd>0?dc_g(s,hd):0);
fn dc_set_if(s:ints,cond:bool,idx:int,val:int) -> ints =
 cond ? ints_set(s,idx,val) : s;
fn dc_set2(s:ints,a:int,b:int,c:int,d:int) -> ints = ints_set(ints_set(s,a,b),c,d);
fn dc_s2(s:ints,o:int,a:int,b:int) -> ints = dc_set2(s,o,a,o+1,b);
fn dc_s3(s:ints,o:int,a:int,b:int,c:int) -> ints = ints_set(dc_s2(s,o,a,b),o+2,c);
fn dc_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ints_set(dc_s3(s,o,a,b,c),o+3,d);
fn dc_s5(s:ints,o:int,a:int,b:int,c:int,d:int,e:int) -> ints = ints_set(dc_s4(s,o,a,b,c,d),o+4,e);
fn dc_r42_s(s:ints,i:int,g:ints,row:int,out:int) -> ints = let v=dc_g(g,row+2+i) in dc_set_if(s,v>0,out+7+i,dc_g(s,880000+v));
fn dc_r42_tail(b:ints,g:ints,row:int,out:int,ec:int) -> ints = ec<=4 ? iterate(dc_r42_s,ec,b,g,row,out) : b;
fn dc_row_42(s:ints,g:ints,row:int,loc:int,n:int,out:int) -> ints =
 let ec=dc_g(g,row+1) in ec<0||ec>4096 ? dc_bad(s) :
 dc_r42_tail(dc_b42(s,loc,n,out,ec),g,row,out,ec);
fn dc_r43_s(s:ints,i:int,hb:int,out:int) -> ints = ints_set(s,out+9+i,dc_g(s,hb+8+i));
fn dc_row_43_cap(s:ints,loc:int,n:int,out:int,na:int,hb:int,lb:int) -> ints =
 iterate(dc_r43_s,lb-1,ints_set(dc_s2(dc_b42(s,loc,n,out,lb),out+7,na,dc_g(s,hb+7)),out+12,1),hb,out);
fn dc_row_43_tail(s:ints,loc:int,n:int,out:int,na:int,nb:int,ha:int,hb:int,lb:int) -> ints =
 na>0&&dc_g(s,ha)==1&&dc_g(s,ha+1)==3&&lb>=1&&lb<=4&&nb>0&&dc_g(s,hb)==42&&dc_g(s,hb+7)>0 ?
   dc_row_43_cap(s,loc,n,out,na,hb,lb) :
 na>0&&nb>0&&dc_g(s,ha+1)==3&&dc_g(s,hb+1)==3 ?
   dc_s2(dc_s2(dc_base(s,loc,n,out,47,3),out+3,0,loc),out+6,na,nb) :
 dc_bad(s);

fn dc_row_43_go(s:ints,loc:int,n:int,out:int,na:int,nb:int,ha:int,hb:int,la:int,lb:int) -> ints =
 na>0&&dc_g(s,ha)==42&&dc_g(s,ha+3)==1&&dc_g(s,ha+7)>0&&nb>0&&dc_g(s,hb)==42&&dc_g(s,hb+7)>0 ?
   dc_s2(dc_b42(s,loc,n,out,0-1),out+7,nb,dc_g(s,ha+7)) :
 la>=1&&lb>=1&&la+lb<=1024 ?
   dc_b42(s,loc,n,out,la+lb) :
 dc_row_43_tail(s,loc,n,out,na,nb,ha,hb,lb);

fn dc_row_43(s:ints,g:ints,row:int,loc:int,n:int,out:int) -> ints =
 let na=dc_g(s,880000+dc_g(g,row+1)),nb=dc_g(s,880000+dc_g(g,row+2)),ha=na>0?dc_head(na):0,hb=nb>0?dc_head(nb):0,la=dc_ints_len(s,dc_g(g,row+1)),lb=dc_ints_len(s,dc_g(g,row+2)) in
 dc_row_43_go(s,loc,n,out,na,nb,ha,hb,la,lb);
fn dc_row_hi2(s:ints,g:ints,row:int,loc:int,n:int,out:int,t:int,op:int) -> ints =
 t==30 ? (dc_g(g,row+1)<0||dc_g(g,row+1)>4096 ? dc_bad(s):dc_s2(dc_base(s,loc,n,out,30,6),out+3,dc_g(g,row+1),loc)) :
 t==42 ? dc_row_42(s,g,row,loc,n,out) :
 t==43 ? dc_row_43(s,g,row,loc,n,out) :
 t==17||t==18 ? ints_set(dc_base(s,loc,n,out,op,2),out+3,t==18?1:0):
 dc_regular(s,g,row,loc,op,n);

fn dc_row_hi(s:ints,g:ints,row:int,loc:int,n:int,out:int,t:int,op:int) -> ints =
 t==40 ? (dc_g(g,row+1)<0||dc_g(g,row+2)<0||dc_g(g,row+1)+dc_g(g,row+2)>dc_g(g,7) ? dc_bad(s):dc_b2(s,loc,n,out,op,5,dc_g(g,row+1),dc_g(g,row+2))) :
 t==41 ? (let ty=dc_type(dc_g(g,row+4))!=0?dc_type(dc_g(g,row+4)):dc_type(dc_g(g,row+1)) in ty==0 ? dc_bad(s):ints_set(dc_base(s,loc,n,out,op,ty),out+3,dc_g(g,row+1))) :
 dc_row_hi2(s,g,row,loc,n,out,t,op);
fn dc_row_mid(s:ints,g:ints,p:int,row:int,loc:int,n:int,out:int,t:int,op:int,slot:int) -> ints =
 op==1 ? (slot<0||slot>=dc_g(g,p+7)||dc_form(g,p,slot)==0||dc_form(g,p,slot)!=dc_type(dc_g(g,row+4)) ? dc_bad(s):ints_set(dc_base(s,loc,n,out,op,dc_form(g,p,slot)),out+2,dc_name(g,p,slot))) :
 t==2 ? (!dc_bytes(g,row+3)||!dc_bytes(g,row+7) ? dc_bad(s):dc_b2(s,loc,n,out,op,1,dc_i32(g,row+3),dc_i32(g,row+7))) :
 dc_row_hi(s,g,row,loc,n,out,t,op);

fn dc_row_go(s:ints,g:ints,p:int,row:int,loc:int,t:int,op:int,n:int) -> ints =
 t==0 ? ints_set(s,880000+loc,0) : op==0||n>28500 ? dc_bad(s):
 dc_row_mid(s,g,p,row,loc,n,dc_head(n),t,op,dc_g(g,row+1));

fn dc_row(s:ints,j:int,g:ints,p:int) -> ints = dc_g(s,5)!=1?s:
 let row=p+15+11*j,t=dc_g(g,row) in
 dc_row_go(s,g,p,row,j+1,t,dc_op(t),dc_g(s,4)+1);
fn dc_dup(a:int,k:int,g:ints,p:int,id:int) -> int = dc_name(g,p,k)==id ? 1 : a;
fn dc_signature(s:ints,k:int,g:ints,p:int,at:int) -> ints = dc_g(s,5)!=1?s:let id=dc_name(g,p,k),ty=dc_form(g,p,k) in
 id<1||id>20||ty==0||iterate(dc_dup,k,0,g,p,id)!=0?dc_bad(s):dc_set2(s,at+4+k,id,at+24+k,ty);
fn dc_close(s:ints,q:int,p:int,g:ints) -> ints = dc_g(s,5)!=1?s:
 let n=dc_g(s,3),top=dc_g(s,880000+dc_g(g,p+6)),rt=dc_type(dc_g(g,p+8)),at=920000+44*n,a=dc_g(g,p+7) in
 top<1||rt!=dc_typeof(s,top)?dc_bad(s):
 ints_set(iterate(dc_signature,a,dc_set2(dc_s4(s,at,dc_g(g,p),top,a,rt),950512+q,1,951024+n,q),g,p,at),3,n+1);
fn dc_ready(s:ints,q:int,p:int,g:ints,n:int) -> ints = dc_g(s,7)!=1?s:
 dc_close(iterate(dc_row,n,ints_set(s,7,0),g,p),q,p,g);
fn dc_one(s:ints,q:int,g:ints) -> ints = dc_g(s,5)!=1||dc_g(s,950512+q)==1?s:
 let p=dc_g(s,950000+q),n=dc_g(g,p+5) in dc_ready(iterate(dc_dep_owned,n,ints_set(s,7,1),g,p),q,p,g,n);
fn dc_pass(s:ints,k:int,g:ints) -> ints = dc_g(s,5)!=1||dc_g(s,3)==dc_g(g,2)?s:iterate(dc_one,dc_g(g,2),s,g);
fn dc_copy(s:ints,i:int,to:int) -> ints = ints_set(s,to+i,dc_g(s,920000+i));
fn dc_region_count(acc:int,k:int,g:ints,p:int) -> int = let t=dc_form(g,p,k) in t==3 ? (acc<8?acc+1:9) : t==1||t==2||t==5||t==6?acc:9;
fn dc_dbl(a:int,i:int) -> int = a+a;
fn dc_reg_mask(a:int,k:int,g:ints,p:int) -> int = dc_form(g,p,k)==3 ? a+iterate(dc_dbl,k,1) : a;
fn dc_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints = ints_set(s,to+i,dc_g(g,from+i));
fn dc_pub_mode(s:ints,g:ints,p:int,a:int,regions:int,nreg:int) -> int =
 let rt=dc_type(dc_g(g,p+8)),f0=dc_form(g,p,0),rop=dc_g(s,dc_head(dc_g(s,880000+dc_g(g,p+6)))) in
 f0!=3&&regions==0&&rt==3&&(rop==42||rop==4||rop==5||rop==31||rop==47) ? 1 :
 regions==0&&rt!=3&&(a>=1||rop==30) ? 2 :
 f0!=3&&regions>=1&&regions<=8&&regions==nreg&&rt!=3&&a>=2 ? 3 :
 f0==3&&regions>=1&&regions<=8&&regions==nreg ? 4 : 0;
fn dc_lo(x:int,p:int) -> bool = x<0||x>524288||(x>0&&p==0);
fn dc_pub_ext(z:ints,regions:int,eb:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints = regions>3 ? dc_s5(z,eb,loanC,loanD,loanE,loanF,loanG) : z;
fn dc_mode_tag(mode:int,a:int,g:ints,p:int,regions:int) -> int =
  mode==1 ? 0-1 : mode==2 ? 0-2 :
  mode==3 ? 0-1000-iterate(dc_reg_mask,a<8?a:8,0,g,p) :
  regions>3 ? 0-regions : 0;
fn dc_publish_go(s:ints,g:ints,f:int,n:int,p:int,a:int,regions:int,mode:int,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
  let pl=dc_g(g,7),psrc=8+15*f+11*dc_g(g,3),ext=regions>3?5:0,ln=9+26*n+44*f+ext,tot=ln+pl,eb=2057+26*n+44*f in
  dc_g(s,5)!=1||dc_g(s,3)!=f||dc_g(g,p)!=dc_g(g,4)||mode==0||((mode==3||mode==4)&&a<1)||a>20||
  dc_type(dc_g(g,p+8))==0||ln>760000||
  owner<1||owner>2097152||loanA<0||loanA>2097152||
  dc_lo(loanB,loanA)||dc_lo(loanC,loanB)||dc_lo(loanD,loanC)||dc_lo(loanE,loanD)||dc_lo(loanF,loanE)||dc_lo(loanG,loanF) ? dc_bad(s) :
  dc_s2(dc_s4(dc_s5(iterate(dc_copy_pool,pl,dc_pub_ext(iterate(dc_copy,44*f,s,2057+26*n),regions,eb,loanC,loanD,loanE,loanF,loanG),g,psrc,eb+ext),2048,61101,n,f,f,dc_mode_tag(mode,a,g,p,regions)),2053,owner,loanA,loanB,4*(owner+loanA+loanB+loanC+loanD+loanE+loanF+loanG)),0,1,tot);
fn dc_publish(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
  let f=dc_g(g,2),p=dc_g(s,950000+dc_g(s,951024+f-1)),a=dc_g(g,p+7),regions=iterate(dc_region_count,a,0,g,p),
  nreg=1+(loanA>0?1:0)+(loanB>0?1:0)+(loanC>0?1:0)+(loanD>0?1:0)+(loanE>0?1:0)+(loanF>0?1:0)+(loanG>0?1:0) in
  dc_publish_go(s,g,f,dc_g(s,4),p,a,regions,dc_pub_mode(s,g,p,a,regions,nreg),owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);

fn dc_schedule(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
 dc_g(s,5)!=1||dc_g(s,2)+dc_g(g,7)!=ints_len(g)||dc_g(s,6)!=dc_g(g,3)?dc_bad(s):
 dc_publish(iterate(dc_pass,dc_g(g,2),s,g),g,owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);
fn gs_source_inventory_typed(s:ints,g:ints,owner:int,loanA:int,loanB:int,loanC:int,loanD:int,loanE:int,loanF:int,loanG:int) -> ints =
 let f=dc_g(g,2),n=dc_g(g,3),pl=dc_g(g,7) in
 ints_len(s)!=1048576||ints_len(g)<34||ints_len(g)>393216||
 dc_g(g,0)!=61423||dc_g(g,1)!=1||dc_g(g,5)!=ints_len(g)||dc_g(g,6)<1||
 pl<0||pl>32768||f<1||f>512||n<1||n>28500||8+15*f+11*n+pl!=ints_len(g)?
 ints_set(s,0,0):
 dc_schedule(iterate(dc_index,f,dc_set2(iterate(dc_zero,262144,s),2,8,5,1),g),g,owner,loanA,loanB,loanC,loanD,loanE,loanF,loanG);
