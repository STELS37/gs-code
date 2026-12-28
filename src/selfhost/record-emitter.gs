// Reusable bounded x86 record-op lowering. Input contains typed operations
// and recipes, not target code. Registers rdi/rsi are owner and full byte
// extent; private vector ABI rdx, stack frame and rax/rdx value+status.
// Output [0]=receipt,[1]=bytes,[2]=entry, bytes in owner[1024...].
// Prototype regpin patch: pins local slots x=0..3 to rbx,r12,r13,r14.
/// Updates state for register-state bad.
fn rs_bad(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,0,0);
/// Computes register-state get.
fn rs_get(s:ints,i:int) -> int = ints_get(s,i,0);
/// Computes register-state rw.
fn rs_rw(s:ints,i:int) -> int = ints_get(s,16+i,0);
/// Computes register-state tok.
fn rs_tok(g:ints,i:int,k:int) -> int = ints_get(g,4+5*i+k,0);
/// Computes register-state is pin opcode.
fn rs_is_pin_op(op:int,x:int) -> int = op>=32 && op<=34 && x>=0 && x<4 ? 1 : 0;
/// Computes register-state tg.
fn rs_tg(s:ints,i:int) -> int = ints_get(s,262144+i,0);
/// Computes register-state is and5.
fn rs_is_and5(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && ref==i+2 && i+2<count && ints_get(g,b+5,0)==65 && ints_get(g,b+6,0)==0 && ints_get(g,b+10,0)==4 ? 1 : 0;
/// Computes register-state pi.
fn rs_pi(g:ints,i:int,op:int) -> int =
  let b=4+5*i in
  op==4 && i>=2 && ints_get(g,b-10,0)==5 && ints_get(g,b-7,0)==i && ints_get(g,b-5,0)==65 && ints_get(g,b-4,0)==0 ? i-3 : i-1;
/// Computes register-state p814.
fn rs_p814(s:ints,g:ints,i:int,op:int) -> int =
  op!=4 && op!=13 ? 0 : let pi=rs_pi(g,i,op) in pi>=0 ? ((ints_get(s,16+(pi),0) >> 24) & 1) : 0;
/// Computes register-state hop.
fn rs_hop(g:ints,r:int,c:int) -> int =
  r>=0 && r+1<c && ints_get(g,4+5*(r)+(0),0)==65 && ints_get(g,4+5*(r)+(1),0)==0 && ints_get(g,4+5*(r+1)+(0),0)==4 ? ints_get(g,4+5*(r+1)+(3),0) : r;
/// Computes register-state hop4.
fn rs_hop4(g:ints,r:int,c:int) -> int =
  let r1=rs_hop(g,r,c) in r1==r ? r :
  let r2=rs_hop(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop(g,r2,c) in r3==r2 ? r2 :
  rs_hop(g,r3,c);
/// Computes register-state hop16.
fn rs_hop16(g:ints,r:int,c:int) -> int =
  let r1=rs_hop4(g,r,c) in r1==r ? r :
  let r2=rs_hop4(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop4(g,r2,c) in r3==r2 ? r2 :
  rs_hop4(g,r3,c);
/// Computes register-state hop64.
fn rs_hop64(g:ints,r:int,c:int) -> int =
  let r1=rs_hop16(g,r,c) in r1==r ? r :
  let r2=rs_hop16(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop16(g,r2,c) in r3==r2 ? r2 :
  rs_hop16(g,r3,c);
/// Computes register-state hop256.
fn rs_hop256(g:ints,r:int,c:int) -> int =
  let r1=rs_hop64(g,r,c) in r1==r ? r :
  let r2=rs_hop64(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop64(g,r2,c) in r3==r2 ? r2 :
  rs_hop64(g,r3,c);
/// Computes register-state tref.
fn rs_tref(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && i>=2 && ints_get(g,b-10,0)==4 && ints_get(g,b-5,0)==65 && ints_get(g,b-4,0)==1 &&
  ref>=0 && ref+1<count && ints_get(g,4+5*(ref)+(0),0)==4 ? ref+1 :
  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;
/// Updates state for register-state set if.
fn rs_set_if(s:ints,c:bool,idx:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = c ? ints_set(s,idx,v) : s;
/// Updates state for register-state trap wl add.
fn rs_trap_wl_add(s:ints,trap:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let old=ints_get(s,1048576+trap,0),s1=ints_set(s,1048576+trap,old+1) in
    old!=0 ? s1 :
    let wc=ints_get(s1,1249998,0) in
    wc<1024 ? rs_set2(s1,1248576+wc,trap,1249998,wc+1) : ints_set(s1,1249998,1025);
/// Computes updated state for register-state br wl add.
fn rs_br_wl_add(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bc=ints_get(s,1249999,0) in
    bc<65536 ? rs_set2(s,1250000+bc,i,1249999,bc+1) : ints_set(s,1249999,65537);
/// Computes updated state for register-state mark tgt.
fn rs_mark_tgt(s:ints,i:int,g:ints) -> ints ensures ints_len(result)==ints_len(s) =
 let ib=4+5*i,op=ints_get(g,ib,0) in
 (op>13 ? (op!=40 && op!=54 && op!=303) : (op!=4 && op!=5 && op!=0 && op!=12 && op!=13)) ? (op==302||op==307||op>=417&&op<=418?rs_region_check(s,i,g,op):s) :
 let count=ints_get(g,1,0),ref=ints_get(g,ib+3,0),trap=ints_get(g,ib+2,0),tb=(4+5*count)+4*op,tref=(op>=4 && op<=5 ? rs_tref(g,i,op,ref,count) : ref) in
 let s1=rs_set_if(rs_set_if(s,(op!=5 || rs_is_and5(g,i,op,ref,count)==0) && ints_get(g,tb+2,0)>=0 && tref>=0 && tref<count,262144+tref,1),ints_get(g,tb+3,0)>=0 && trap>=0 && trap<count,262144+trap,1) in
 let s2=(op==4 || op==5 || op==12 || op==13 || op==303 ? rs_br_wl_add(s1,i) : s1) in
 op==303 && trap>=0 && trap<count ? rs_trap_wl_add(s2,trap) : s2;
/// Computes register-state is 66 as pair.
fn rs_is_66_as_pair(s:ints,g:ints,i:int,count:int) -> int =
  i+2<count && ints_get(s,262144+(i+1),0)==0 && ints_get(s,262144+(i+2),0)==0 &&
  ints_get(g,4+5*(i+1)+(0),0)==66 && ints_get(g,4+5*(i+1)+(2),0)==0 &&
  ints_get(g,4+5*(i+1)+(1),0)>=0 && ints_get(g,4+5*(i+1)+(1),0)<=127 &&
  (ints_get(g,4+5*(i+2)+(0),0)==124 || ints_get(g,4+5*(i+2)+(0),0)==125) ? 1 : 0;
/// Computes register-state is m1 start.
fn rs_is_m1_start(s:ints,g:ints,i:int,count:int) -> int =
  i+2<count && ints_get(s,262144+(i+1),0)==0 && ints_get(s,262144+(i+2),0)==0 &&
  ints_get(g,4+5*(i+1)+(0),0)==66 && ints_get(g,4+5*(i+1)+(1),0)==1 && ints_get(g,4+5*(i+1)+(2),0)==0 &&
  ints_get(g,4+5*(i+2)+(0),0)==125 &&
  (i+3>=count || ints_get(s,262144+(i+3),0)==1 ||
    (let n3=ints_get(g,4+5*(i+3)+(0),0) in n3!=4 && n3!=13 && n3!=26 && n3!=34 && n3!=40 && n3!=69 && n3!=80 && n3!=124 && n3!=167 && n3!=172 && n3!=173 && n3!=305 && rs_is_66_as_pair(s,g,i+2,count)==0)) ? 1 : 0;
/// Computes register-state is m1 end.
fn rs_is_m1_end(s:ints,g:ints,i:int) -> int =
  i>=2 && ((ints_get(s,16+(i-2),0) >> 25) & 1)==1 && ((ints_get(s,16+(i-1),0) >> 25) & 1)==1 &&
  ints_get(g,4+5*(i-2)+(0),0)==66 && ints_get(g,4+5*(i-2)+(1),0)==0 && ints_get(g,4+5*(i-2)+(2),0)==0 &&
  ints_get(g,4+5*(i-1)+(0),0)==66 && ints_get(g,4+5*(i-1)+(1),0)==1 && ints_get(g,4+5*(i-1)+(2),0)==0 ? 1 : 0;
/// Computes register-state p66as.
fn rs_p66as(s:ints,i:int) -> int = i>0 ? ((ints_get(s,16+(i-1),0) >> 25) & 1) : 0;
/// Computes register-state is l12.
fn rs_is_l12(s:ints,g:ints,i:int,op:int) -> int = op==124 && i>=3 && ints_get(g,4+5*(i-1)+(0),0)==32 && rs_p66as(s,i)==1 ? 1 : 0;
/// Computes register-state is i32e.
fn rs_is_i32e(s:ints,g:ints,i:int,op:int) -> int = op==13 && i>0 && ints_get(g,4+5*(i-1)+(0),0)==114 && rs_p66as(s,i)==1 ? 1 : 0;
/// Computes updated state for register-state span end write.
fn rs_span_end_wr(s:ints,i:int,h:int,ne:int,sk_out:int,f_drop:int,f_rcx:int,fl16:int,f_66_as:int,fcode:int,s15:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ne<0 ? rs_bad(s) :
    let s1=rs_set2(s,16+i,h+(sk_out==1?2097152:0)+(f_drop==1?4194304:0)+(f_rcx==1?8388608:0)+(fl16==1?16777216:0)+(f_66_as==1?33554432:0)+fcode*67108864,1,h+ne) in
    ints_get(s1,15,0)==s15 ? s1 : ints_set(s1,15,s15);

/// Computes register-state im check ok status.
fn rs_im_ok(s:ints,g:ints,i:int,count:int) -> int =
  i+1<count && ints_get(g,4+5*(i+1)+(0),0)==124 && ints_get(s,262144+(i+1),0)==0 &&
  (i+2>=count || ints_get(s,262144+(i+2),0)==1 ||
    (let n2=ints_get(g,4+5*(i+2)+(0),0) in n2!=4 && n2!=13 && n2!=26 && n2!=34 && n2!=40 && n2!=69 && n2!=80 && n2!=167 && n2!=172 && n2!=173 && n2!=305)) ? 1 : 0;
/// Computes register-state compare unequal value.
fn rs_ne_val(g:ints,i:int,op:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,f_prev:int,praw:int,p_81_4:int,mode:int,sum124:int) -> int
  = let x=op==66 || op==40 || op==54 ? ints_get(g,4+5*(i)+(1),0) : 0 in
    mode==5 ? 2 : mode==1 ? 13 : mode==2 ? 6-f_drop : mode==3 ? 0 : mode==4 ? 5 : f_66_as==1 ? (op==5 ? 2 : 0) : p_66_as==1 ? (op==126 ? 6-f_drop : (sum124==1 ? 4 : 5)) : op==124 && f_drop==0 ? (f_prev==1 && ((praw >> 22) & 3)!=2 ? 4 : 5) : op==125 && f_drop==0 && f_prev==0 ? 5 : (op==66 && ints_get(g,4+5*(i)+(2),0)==0 && x>=0 && x<=127 ? (x==0 ? 2 : f_rcx==1 ? 3 : f_drop==1 ? 5 : 2) : ne0-(f_rcx+f_drop))-f_prev-(7*f_81_4)-(3*p_81_4)-((op==40 || op==54) && f_prev==0 ? (x==0 ? (op==54 ? 15 : 6) : x>=1 && x<=127 ? 2 : 0) : op==40 && x==0 && f_prev==1 ? 16 : op==33 && f_prev==1 ? -2 : 0);
/// Computes updated state for register-state span end compare unequal continue.
fn rs_span_end_ne_go(s:ints,g:ints,i:int,op:int,h:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,sk_out:int,fcode:int,fold124:int,sum124:int,dead:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d1=(dead & 1),
        f_prev=(dead >> 1),
        praw=op==124 && f_drop==0 && f_prev==1 && i>0 ? ints_get(s,16+(i-1),0) : 0,
        pl12=op==167 && i>0 && rs_is_l12(s,g,i-1,ints_get(g,4+5*(i-1)+(0),0))==1 && f_prev==1 && f_66_as==0 ? 1 : 0,
        fld=(fold124 & 1),
        mode=fold124>=16 ? 5 : fold124>=8 ? 4 : fold124>=4 ? 1 : fold124>=2 ? 2 : fld==1 ? 3 : 0
    in rs_span_end_wr(s,i,h,d1==1 ? 0 : rs_ne_val(g,i,op,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,f_prev,praw,(op==4||op==13 ? rs_p814(s,g,i,op) : 0),mode,sum124)-2*pl12,sk_out,f_drop,f_rcx,(f_81_4==1||d1==1)?1:0,f_66_as,fcode,fld==1?sum124:(op==66 && f_66_as==1?ints_get(s,15,0):0));
/// Computes updated state for register-state span end byte.
fn rs_span_end_b(s:ints,g:ints,i:int,op:int,h:int,count:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,praw:int,f_prev:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let l12=op==124 ? rs_is_l12(s,g,i,op) : 0,
        i32e=op==13 ? rs_is_i32e(s,g,i,op) : 0,
        im_a=op==126 && p_66_as==0 && f_66_as==0 && f_drop==1 && f_prev==0 ? rs_im_ok(s,g,i,count) : 0,
        im_p=op==124 && i>0 && ints_get(g,4+5*(i-1)+(0),0)==126 && praw>=67108864 ? 1 : 0,
        p124=p_66_as==1 && l12==0,
        o124=op==124 && p124,
        acc=o124 ? ints_get(s,15,0) : 0,
        sum124=acc+(p124 ? ints_get(g,4+5*(i-1)+(1),0) : 0),
        fold124=o124 ? (rs_is_66_as_pair(s,g,i,count)==1 && ints_get(g,4+5*(i+2)+(0),0)==124 && sum124+ints_get(g,4+5*(i+1)+(1),0)<=127 ? 1 : 0) : 0,
        sk_out=im_a==1 || im_p==1 || i32e==1 ? 0 : fold124==1 ? (p_66_as==1 ? ((praw >> 21) & 1) : 0) : (op==66 && f_66_as==1 && i>0 && ints_get(g,4+5*(i-1)+(0),0)==124 && ((praw >> 21) & 1)==1 && praw>=67108864 && (praw >> 26)==1 ? 1 : f_prev),
        fcode=im_a==1 ? 1 : (fold124==1 ? 1 : (acc>0 ? sum124+1 : 0)),
        jtdead=(op!=65 && op!=5) ? 0 : let b=4+5*i in (op==65 && i>=1 && ints_get(g,b-5,0)==4 && ints_get(g,b+1,0)==1 && i+1<count && rs_tref(g,i+1,ints_get(g,b+5,0),ints_get(g,b+8,0),count)!=ints_get(g,b+8,0)) || (op==5 && rs_is_and5(g,i,op,ints_get(g,4+5*(i)+(3),0),count)==1) || (op==65 && ints_get(g,b+1,0)==0 && i>=1 && i+1<count && ints_get(g,b-5,0)==5 && ints_get(g,b-2,0)==i+1 && ints_get(g,b+5,0)==4) ? 1 : 0
    in rs_span_end_ne_go(s,g,i,op,h,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,sk_out,fcode,(im_p==1?1:fold124)+2*l12+4*i32e+8*im_a+(op==125 && rs_is_m1_end(s,g,i)==1 ? 16 : 0),sum124,jtdead+2*f_prev);

/// Computes updated state for register-state span go2.
fn rs_span_go2(s:ints,i:int,g:ints,op:int,h:int,count:int,ne0:int,f_66_as:int,can_nxt:int,nop:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f_rcx=f_66_as==0 && op==66 && (nop==54 || (nop>=70 && nop<=90 && nop!=80) || (nop>=106 && nop<=108) || (nop>=113 && nop<=114) || (nop>=124 && nop<=137)) ? 1 : 0,
        f_81_4=op>=81 && op<=89 && ((nop==4 || nop==13) || (i+3<count && ints_get(s,262144+(i+3),0)==0 && rs_is_and5(g,i+1,nop,ints_get(g,4+5*(i+1)+(3),0),count)==1)) ? 1 : 0,
        f_drop=f_66_as==0 && f_81_4==0 && f_rcx==0 && can_nxt==1 && rs_is_pin_op(op,x)!=1 && (op==27 || op==29 || op==34 || op==40 || op==66 || op==69 || (op>=70 && op<=90 && op!=80) || (op>=106 && op<=108) || op>=113 && op<=114 || (op>=124 && op<=137) || op==167 || op>=172 && op<=173 || op==303 || ((op==405 || op==406 || op==410) && nop==33)) && ((rs_is_pin_op(nop,ints_get(g,4+5*(i+1)+(1),0))!=1 && (nop==4 || nop==13 || nop==26 || (nop==33 && (op!=66 || x<0 || x>127 || ints_get(g,4+5*(i)+(2),0)!=0) && op!=124 && op!=125) || nop==34 || nop==40 || nop==69 || nop==80 || nop==167 || nop>=172 && nop<=173 || nop==305) && (nop!=26 || i+2<count)) || (op!=124 && op!=125 && (nop==124 || rs_is_66_as_pair(s,g,i,count)==1))) ? 1 : 0
    in (let praw__97065=i>0 ? ints_get(s,16+(i-1),0) : 0 in
    rs_span_end_b(s,g,i,op,h,count,ne0,f_66_as,f_rcx,f_81_4,f_drop,op>=124 && op<=126 && rs_p66as(s,i)==1 ? 1 : 0,praw__97065,(praw__97065 & 16777215)>=4194304 ? 1 : 0));

/// Computes register-state f66as calc.
fn rs_f66as_calc(s:ints,i:int,g:ints,op:int,count:int,ref:int,trap:int,x:int,nop:int) -> int =
  op!=167 && op!=66 && op!=5 && op!=126 && op!=32 && op!=83 && op!=85 && op!=114 ? 0 :
  let p66=rs_p66as(s,i),pop=p66==1 ? ints_get(g,4+5*(i-1)+(0),0) : -1 in
  (op==167 && nop==54) || (op==66 && ((trap==0 && x==0 && nop==66 && rs_is_m1_start(s,g,i,count)==1) || (trap==0 && x>=0 && x<=127 && (nop>=124&&nop<=125 || (nop==126 && x==4))) || (let b=4+5*i in
  i+6<count && ints_get(g,b+1,0)==-2147483648 && ints_get(g,b+2,0)==-1 &&
  ints_get(g,b+5,0)==83 && ints_get(g,b+10,0)==32 &&
  ints_get(g,b+15,0)==66 && ints_get(g,b+16,0)==2147483647 &&
  ints_get(g,b+20,0)==85 && ints_get(g,b+25,0)==114 && ints_get(g,b+30,0)==13 &&
  ints_get(s,262144+(i+1),0)+ints_get(s,262144+(i+2),0)+ints_get(s,262144+(i+3),0)+ints_get(s,262144+(i+4),0)+ints_get(s,262144+(i+5),0)+ints_get(s,262144+(i+6),0)==0 ? 1 : 0)==1)) || (op==5 && ref==i+2 && i+1<count && ints_get(g,4+5*(i+1)+(0),0)==65) || (p66==1 && ((op==126 && i+2<count && ints_get(s,262144+(i+2),0)==0 && nop==32 && ints_get(g,4+5*(i+1)+(1),0)==1 && ints_get(g,4+5*(i+2)+(0),0)==124) || (op==32 && (pop==126 || pop==83)) || op==83 || (op==66 && pop==32) || op==85 || op==114)) ? 1 : 0;


/// Computes register-state tm.
fn rs_tm(s:ints) -> int = ints_len(s)==4194304 ? 8191 : 4095;
/// Computes register-state xm.
fn rs_xm(s:ints) -> int = ints_len(s)==4194304 ? 65536 : 10100;

/// Computes updated state for register-state span check.
fn rs_span_chk(s:ints,i:int,g:ints,op:int,at:int,n:int,j:int,t:int,h:int,count:int,ref:int,trap:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let nt=((op<22 || op>31 || op==26 || op==30) && (op<308 || op>418)) ? 1 : 0,
        f302=op==302 || op==307 ? 1 : 0,
        el=(nt==1 ? (op==65 ? 2 : op==66 ? (trap==0 ? (x==0 ? 3 : 6) : (trap==-1 && x<0 ? 8 : 11)) : op==307 ? n+5-(ref==1?17:0) : op==302 ? 10 : op==303 ? (x<=15 ? 26 : 29) : rs_is_pin_op(op,x)==1 ? (op>=32&&op<=33 ? (x==0 ? 1 : 2) : 4) : op>=32&&op<=33 && x>=4 && x<=15 ? 3 : n) : (op==28 ? 95 : op==24 ? 47 : op==31 ? 21 : op==25 ? 3 : op==23 ? 6 : op==22 ? 1 : op==29 ? 38 : op==27 ? 8 : op==308 ? 4 : op==309 ? 45 : op==310 ? 9 : op==311 ? 9 : op==312 ? 8 : op==313 ? 11 : op==314 ? 20 : op==315 ? 19 : op==316 ? 20 : op==317 ? 85 : op==318 ? 10 : op==319 ? 1 : op==320 ? 32 : op==321 ? 11 : op==322 ? 9 : op==323 ? 10 : op==324 ? 11 : op==325 ? 11 : op==326 ? 15 : op==327 ? 10 : op==328 ? 8 : op==329 ? 11 : op==330 ? 13 : op==331 ? 10 : op==332 ? 10 : op==333 ? 11 : op==334 ? 9 : op==335 ? 10 : op==336 ? 9 : op==337 ? 9 : op==338 ? 8 : op==339 ? 10 : op==340 ? 11 : op==341 ? 11 : op==342 ? 11 : op==343 ? 15 : op==344 ? 10 : op==345 ? 10 : op==346 ? 10 : op==347 ? 11 : op==348 ? 13 : op==349 ? 8 : op==350 ? 11 : op==351 ? 10 : op==352 ? 10 : op==353 ? 10 : op==354 ? 13 : op==355 ? 11 : op==356 ? 10 : op==357 ? 10 : op==358 ? 10 : op==359 ? 9 : op==360 ? 18 : op==361 ? 18 : op==362 ? 11 : op==363 ? 8 : op==364 ? 10 : op==365 ? 10 : op==366 ? 10 : op==367 ? 8 : op==368 ? 11 : op==369 ? 13 : op==370 ? 9 : op==371 ? 10 : op==372 ? 9 : op==373 ? 10 : op==374 ? 10 : op==375 ? 11 : op==376 ? 13 : op==377 ? 13 : op==378 ? 10 : op==379 ? 9 : op==380 ? 10 : op==381 ? 11 : op==382 ? 11 : op==383 ? 11 : op==384 ? 10 : op==385 ? 13 : op==386 ? 9 : op==387 ? 11 : op==388 ? 9 : op==389 ? 11 : op==390 ? 11 : op==391 ? 11 : op==392 ? 11 : op==393||op==394 ? 10 : op==395||op==396||op==397 ? 11 : op==398||op==400 ? 15 : op==399||op==402||op==403||op==404 ? 13 : op==401 ? 9 : op==405 ? 7 : op==406 ? 8 : op==407 ? 28 : op==408 ? 17 : op==409 ? 13 : op>=410&&op<=412 ? 6 : op==413 ? 12 : op==414 ? 9 : op==415 ? 10 : op==416 ? 13 : op>=417&&op<=418 ? 14 : n)),
        ne0=op==303 && (trap==ints_get(s,13,0) || trap==ints_get(s,14,0)) ? (x>=1 && x<=15 ? 16 : 23) : el
    in op<0 || op>418 || h<0 || h+el>=1835008 ||
       ((f302==1 || op==303) && (x<1 || x>24)) ||
       (op==307 && (ref<0 || ref>1 || n!=101 || j!=-1 || t!=-1)) ||
       (f302==1 && (trap<0 || trap>rs_tm(s))) ||
       (op>=32 && op<=34 && (x<0 || x>rs_tm(s))) ||
       ((op==40 || op==54) && (x<0 || x>rs_xm(s))) ||
       (nt==1 && ((at<1232 || n<0 || n>128 || (4+5*count)+at+n>ints_len(g)) ||
        (j>=0 && op!=300 && op!=301 && (ref<0 || ref>=count || j+4>n)) ||
        (t>=0 && (trap<0 || trap>=count || t+4>n)))) ? rs_bad(s) :
    (let can_nxt__97069=i+1<count && ints_get(s,262144+(i+1),0)==0 ? 1 : 0,
        nop=can_nxt__97069==1 ? ints_get(g,4+5*(i+1)+(0),0) : -1,
        f_66_as=rs_f66as_calc(s,i,g,op,count,ref,trap,x,nop)
    in rs_span_go2(s,i,g,op,h,count,ne0,f_66_as,can_nxt__97069,nop,x));
/// Computes updated state for register-state span.
fn rs_span(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,0)!=1 ? s :
    let count=ints_get(g,1,0),ib=4+5*i,op=ints_get(g,ib,0),h=ints_get(s,1,0) in
    op>=22 && op<=31 && op!=26 && op!=27 && op!=29 && op!=30 ?
      (let ne0=(op==28 ? 95 : op==24 ? 47 : op==31 ? 21 : op==25 ? 3 : op==23 ? 6 : 1) in
       h<0 || h+ne0>=1835008 ? rs_bad(s) :
       let fp=(i>0 && (ints_get(s,16+(i-1),0) & 16777215)>=4194304 ? 1 : 0) in
       rs_span_end_ne_go(s,g,i,op,h,ne0,0,0,0,0,0,fp,0,0,0,2*fp)) :
    let tb=(4+5*count)+4*op in
    rs_span_chk(s,i,g,op,ints_get(g,tb,0),ints_get(g,tb+1,0),ints_get(g,tb+2,0),ints_get(g,tb+3,0),h,count,ints_get(g,ib+3,0),ints_get(g,ib+2,0),ints_get(g,ib+1,0));

/// Computes register-state byte.
fn rs_byte(x:int,i:int) -> int =
  let y=(x<(-2147483648) || x>2147483647 ? 0 : x) in
  ((y >> (i*8)) & 255);
/// Computes register-state piece set.
fn rs_piece_s(s:ints,w:int) -> int =
  w< -20 ? -1 :
  w>= -4 ? rs_byte(ints_get(s,6,0),-w-1) :
  w>= -8 ? rs_byte(ints_get(s,7,0),-w-5) :
  w>= -12 ? rs_byte(ints_get(s,8,0),-w-9) :
  w>= -16 ? rs_byte(ints_get(s,9,0),-w-13) :
  rs_byte(ints_get(s,10,0),-w-17);

/// Computes updated state for register-state fill.
fn rs_fill(s:ints,i:int,g:ints,at:int,dst:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = (let w=ints_get(g,at+i,0) in
     w>=0 ? (w>255 ? rs_bad(s) : ints_set(s,dst+i,w)) :
     let v=rs_piece_s(s,w) in v<0 || v>255 ? rs_bad(s) : ints_set(s,dst+i,v));
/// Computes updated state for register-state emit pin ls.
fn rs_emit_pin_ls(s:ints,i:int,p:int,ld:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_put_i32(s,262144+p+i*4,(i==0?72:76)+(ld==1?139:137)*256+(93+8*i)*65536+(-8-8*i)*16777216);
/// Updates state for register-state set 3 slots.
fn rs_s3(s:ints,o:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(s,o,a),o+1,b),o+2,c);
/// Updates state for register-state set 4 slots.
fn rs_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(s,o,a),o+1,b),o+2,c),o+3,d);
/// Updates state for register-state set 2 slots.
fn rs_set2(s:ints,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,a,b),c,d);
/// Computes updated state for register-state byte 2.
fn rs_b2(s:ints,o:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,o,a),o+1,b);
/// Updates state for register-state b1w.
fn rs_b1w(s:ints,o:int,a:int,v:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=(v<(-2147483648) || v>2147483647 ? 0 : v) in
    ints_set(ints_set(ints_set(ints_set(ints_set(s,o,a),o+1,(y & 255)),o+2,((y >> 8) & 255)),o+3,((y >> 16) & 255)),o+4,((y >> 24) & 255));
/// Updates state for register-state w1b.
fn rs_w1b(s:ints,o:int,v:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=(v<(-2147483648) || v>2147483647 ? 0 : v) in
    ints_set(ints_set(ints_set(ints_set(ints_set(s,o,(y & 255)),o+1,((y >> 8) & 255)),o+2,((y >> 16) & 255)),o+3,((y >> 24) & 255)),o+4,b);
/// Computes updated state for register-state w2.
fn rs_w2(s:ints,o:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y0=(a<(-2147483648) || a>2147483647 ? 0 : a),y1=(b<(-2147483648) || b>2147483647 ? 0 : b) in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,o,(y0 & 255)),o+1,((y0 >> 8) & 255)),o+2,((y0 >> 16) & 255)),o+3,((y0 >> 24) & 255)),o+4,(y1 & 255)),o+5,((y1 >> 8) & 255)),o+6,((y1 >> 16) & 255)),o+7,((y1 >> 24) & 255));
/// Computes updated state for register-state w3.
fn rs_w3(s:ints,o:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_put_i32(rs_w2(s,o,a,b),o+8,c);
/// Computes updated state for register-state w4.
fn rs_w4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_w2(rs_w2(s,o,a,b),o+8,c,d);
/// Computes updated state for register-state emit stub load trap.
fn rs_emit_stub_load_trap(s:ints,p:int,tgt:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s1=iterate(rs_emit_pin_ls,4,s,p,1),o=262144+p+16 in
    tgt<0 ? ints_set(s1,o,195) :
    rs_w3(s1,o,1976730952,-379993343,tgt-(p+28));
/// Computes updated state for register-state emit tramp.
fn rs_emit_tramp(s:ints,k:int,base:int,lt_off:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=k+1,p=base+13*k,o=262144+p in
    rs_b1w(rs_w2(s,o,-2092410047,1396768964+8*x*256),o+8,233,lt_off-(p+13));
/// Computes updated state for register-state trap best wl one.
fn rs_trap_best_wl_one(s:ints,y:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c0=ints_get(s,15,0),y0=ints_get(s,13,0),c1=ints_get(s,12,0),y1=ints_get(s,14,0) in
    c>c0 || (c==c0 && y<y0) ? rs_s4(s,12,c0>c1 || (c0==c1 && y0<y1)?c0:c1,y,c0>c1 || (c0==c1 && y0<y1)?y0:y1,c) :
    c>c1 || (c==c1 && y<y1) ? rs_set2(s,12,c,14,y) : s;
/// Computes updated state for register-state trap best0.
fn rs_trap_best0(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=ints_get(s,1048576+i,0) in
    c==0 ? s : rs_trap_best_wl_one(s,i,c);
/// Computes updated state for register-state trap best wl.
fn rs_trap_best_wl(s:ints,k:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=ints_get(s,1248576+k,0),c=ints_get(s,1048576+y,0) in
    c==0 ? s : rs_trap_best_wl_one(s,y,c);
/// Computes updated state for register-state trap best.
fn rs_trap_best(s:ints,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let wc=ints_get(s,1249998,0) in
    wc<=1024 ? iterate(rs_trap_best_wl,wc,s) : iterate(rs_trap_best0,count,s);

/// Computes updated state for register-state emit rodata lea.
fn rs_emit_rodata_lea(s:ints,p:int,x:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=(rbase+x)-(p+7),b=262144+p in
    let b0=rs_byte(d,0) in rs_w2(s,b,363848+(b0>=128?b0-256:b0)*16777216,rs_byte(d,1)+rs_byte(d,2)*256+rs_byte(d,3)*65536+1342177280);

/// Updates state for register-state copy pool.
fn rs_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,262144+to+i,ints_get(g,from+i,0));

/// Computes updated state for register-state write i32.
fn rs_put_i32(s:ints,b:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=(x<(-2147483648) || x>2147483647 ? 0 : x) in
    ints_set(ints_set(ints_set(ints_set(s,b,(y & 255)),b+1,((y >> 8) & 255)),b+2,((y >> 16) & 255)),b+3,((y >> 24) & 255));
/// Updates state for register-state dr set.
fn rs_dr_set(s:ints,o:int,dr:int,want:int,off:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = dr==want ? ints_set(s,o+off,v) : s;
/// Updates state for register-state emit 66 continue.
fn rs_emit_66_go(s:ints,o:int,a:int,b:int,dr:int,rcx:int) -> ints ensures ints_len(result)==ints_len(s) =
 b==0 && a>=0 && a<=127 && (dr==0 || (dr==2 && a>=1)) ? rs_dr_set(rs_b2(s,o,106,a),o,dr,2,2,89) :
 (let s1=b==0 ? (a==0 ? rs_b2(s,o,49,192+9*rcx) : rs_b1w(s,o,184+rcx,a)) : b==-1 && a<0 ? rs_put_i32(rs_put_i32(s,o,12633928+rcx*65536),o+3,a) : rs_w2(rs_b2(s,o,72,184+rcx),o+2,a,b) in dr==0 ? ints_set(s1,o+(b==0 ? (a==0 ? 2 : 5) : (b==-1 && a<0 ? 7 : 10)),80) : s1);

/// Computes updated state for register-state emit as immediate.
fn rs_emit_as_imm(s:ints,p:int,sub:int,imm:int,dr:int,sk:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,
        m1=sk==1?(sub==1?1355349832:1354825544):dr==0?(sub==1?604831560:604307272):(sub==1?-922793896:-1057011624),
        m2=sk==1?(sub==1?15237960:12616520)+imm*16777216:dr==0?(sub==1?606896968:604275528):(sub==1?-394049448:-1065138088),
        b=sk==1?80:imm in
    imm==1 ? rs_put_i32(s,o,m1) : rs_w1b(s,o,m2,b);
/// Computes updated state for register-state emit 8183.
fn rs_emit_8183(s:ints,p:int,m:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    rs_w3(s,o,961042521,m,1354806799);
/// Computes updated state for register-state emit arr tail.
fn rs_emit_arr_tail(s:ints,o:int,t:int,is_st:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s2=rs_put_i32(rs_w1b(rs_put_i32(s,o,71339340),o+4,267401545,135),o+9,t) in
    is_st==1 ? rs_s3(s2,o+13,137,12,7) : rs_put_i32(s2,o+13,1342637195);
/// Computes updated state for register-state emit 4054.
fn rs_emit_4054(s:ints,p:int,a:int,t:int,is54:int,sk:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    is54==0 && a==0 && sk==1 ? ints_set(rs_put_i32(rs_b2(rs_b1w(s,o,232,ints_get(s,12,0)+560-(p+5)),o+5,15,130),o+7,t+10),o+11,80) :
    is54==1 && a==0 ? rs_put_i32(rs_b2(rs_b1w(s,o,232,ints_get(s,12,0)+579-(p+5)),o+5,15,130),o+7,t+4) :
    let off=a==0?(is54==1?2:3):a>=1&&a<=127?7+is54:9+is54,dt=a==0?(is54==1?8:6):a>=1&&a<=127?2:0 in
    rs_emit_arr_tail((is54==0 ? (a==0 ? rs_put_i32(s,o,12618072) : a>=1 && a<=127 ? rs_w2(s,o,1220577624,49283+a*65536) : rs_put_i32(rs_w1b(s,o,1220577624,5),o+5,a)) : (a==0 ? rs_b2(s,o,89,88) : a>=1 && a<=127 ? rs_w2(s,o,-1064740775,12616520+a*16777216) : rs_put_i32(rs_b2(rs_put_i32(s,o,-1064740775),o+4,72,5),o+6,a))),o+off,t+dt,is54);
/// Updates state for register-state 303 tail.
fn rs_303_tail(s3:ints,o:int,p:int,t:int,k:int,is_t0:int,is_t1:int,stub_save:int,sh:int) -> ints ensures ints_len(result)==ints_len(s3) = (is_t0==1 || is_t1==1) ? ints_set(rs_b1w(s3,o+17,232,(is_t0==1?stub_save+42:stub_save+70)-(p+22)),o+22,80) : sh==1 ? rs_s3(rs_b1w(s3,o+k,232,(stub_save+22)-(p+k+5)),o+k+5,117,t<0?256+t:t,80) : ints_set(rs_put_i32(rs_put_i32(rs_b1w(s3,o+k,232,(stub_save+22)-(p+k+5)),o+k+5,34063),o+k+7,t),o+k+11,80);
/// Updates state for register-state emit 303 continue.
fn rs_emit_303_go(s2:ints,o:int,p:int,x:int,a:int,t:int,is_t0:int,is_t1:int,sp:int,stub_save:int,sh:int) -> ints
  ensures ints_len(result)==ints_len(s2)
  = (is_t0==1 || is_t1==1) && x>=1 && sp==1 ? ints_set(rs_b1w(s2,o+10,232,((is_t0==1?stub_save+98:stub_save+293)+13*(x-1))-(p+15)),o+15,80) :
    rs_303_tail(sp==1 ? rs_put_i32(s2,o+10,12878664+a*16777216) : rs_put_i32(rs_put_i32(s2,o+10,12878152),o+13,a),o,p,t,sp==1?14:17,is_t0,is_t1,stub_save,sh);

/// Computes register-state jcc inverse.
fn rs_jcc_inv(pop:int) -> int =
  pop>=81 && pop<=82 ? 86-pop : pop==83 ? 13 : pop==84 ? 3 : pop==85 ? 14 : pop==86 ? 6 : pop==87 ? 15 : pop==88 ? 7 : 12;
/// Computes register-state jcc dir.
fn rs_jcc_dir(pop:int) -> int =
  let c=rs_jcc_inv(pop) in (c & 1)==0 ? c+1 : c-1;




/// Computes updated state for register-state emit 4.
fn rs_emit_4(s:ints,o:int,j:int,jb:int,p814:int,sh:int,jcc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = p814==1 ? (sh==1 ? rs_b2(s,o,112+jcc,jb) : rs_put_i32(rs_b2(s,o,15,128+jcc),o+2,j)) :
              (sh==1 ? rs_w1b(s,o,1958774104,jb) : rs_put_i32(rs_w1b(s,o,264275288,132),o+5,j));


/// Computes updated state for register-state write opcode hi continue.
fn rs_write_op_hi_go(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,o:int,j:int,jb:int,f66as:int,sh:int,p814:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pop=p814==1 ? ints_get(g,4+5*(rs_pi(g,i,op))+(0),0) : 0,jcc=p814==1 ? (op==13 ? rs_jcc_dir(pop) : rs_jcc_inv(pop)) : 5 in
    f66as==1 && (op==83 || op==126 || op==167) ? s :
    op==4 || (op==13 && p814==1) ? rs_emit_4(s,o,j,jb,p814,sh,jcc) :
    op==5 || op==12 ? (op==5 && rs_is_and5(g,i,op,ints_get(g,4+5*(i)+(3),0),ints_get(g,1,0))==1 ? s :
    f66as==1 || sh==1 ? rs_b2(s,o,235,f66as==1?2:jb) : rs_b1w(s,o,233,j)) :
    op==13 && rs_is_i32e(s,g,i,op)==1 ? (let s1__97059=rs_put_i32(s,o,-933017512) in
    sh==1 ? rs_w1b(s1__97059,o+4,1976056136,jb) :
            rs_put_i32(rs_w1b(s1__97059,o+4,264780104,133),o+9,j)) :
    op==83 && ((raw >> 24) & 1)==0 ? rs_emit_8183(s,p,-1063514168) :
    op==126 ? (let q=262144+p in raw>=67108864 ? rs_b1w(s,q,232,ints_get(s,12,0)+609-(p+5)) : rs_p66as(s,i)==1 ? rs_dr_set(rs_w1b(s,q,-524203944,2),q,dr,0,5,80) : rs_s3(rs_put_i32(s,q,256399449),q+4,175,193,80)) :
    op==167 ? rs_put_i32(s,o,1354795352) :
    op==172 ? rs_w1b(s,o,-1067235240,80) :
    (op>=124&&op<=125 ? (op==124 && i>0 && ints_get(g,4+5*(i-1)+(0),0)==126 && ints_get(s,16+(i-1),0)>=67108864 ? s : op==124 && (rs_is_l12(s,g,i,op))==1 ? rs_dr_set(rs_w1b(s,262144+p,76366168,132),262144+p,dr,0,5,80) :
    (rs_p66as(s,i))==1 ? (let __lv1028_0=op==124?(raw<67108864?0:(raw >> 26)):0 in
    op==125 && rs_is_m1_end(s,g,i)==1 ? rs_b2(s,o,106,255) : (__lv1028_0==1 ? s : rs_emit_as_imm(s,p,op-124,__lv1028_0>1?__lv1028_0-1:ints_get(g,4+5*(i-1)+(1),0),dr,((ints_get(s,16+(i-1),0) >> 21) & 1)))) :
    op==124 && sk==1 ? rs_put_i32(s,262144+p,dr==0?604242248:-939440039) :
    dr==0 && sk==0 ? rs_w1b(s,262144+p,op==124?201410649:204032089,36) :
    ints_set(rs_w1b(s,262144+p,op==124?21518425:692607065,200),262144+p+5,80)) : (op==26 ? ints_set(s,262144+p,88) :
    op>=81 && op<=89 && (((raw >> 24) & 1))==1 ? (sk==1 ? rs_put_i32(s,262144+p,-935770024) : rs_w1b(s,262144+p,961042521,200)) :
    op==81 ? rs_emit_8183(s,p,-1064038456) :
    op==303 ? (let __ia1026_3=ints_get(s,6,0), __ia1026_6=ints_get(g,4+5*(i)+(2),0), __ia1026_7=ints_get(s,12,0) in let __lv1026_0=262144+p,__lv1026_1=__ia1026_6==ints_get(s,13,0)?1:0,__lv1026_2=__lv1026_1==0 && __ia1026_6==ints_get(s,14,0)?1:0,__lv1026_3=__ia1026_3<=127?1:0,__lv1026_4=rs_b1w(rs_b1w(s,__lv1026_0,232,__ia1026_7-(p+5)),__lv1026_0+5,232,(ints_get(s,9,0))) in
 rs_emit_303_go(__lv1026_4,__lv1026_0,p,(ints_get(s,8,0)),__ia1026_3,(ints_get(s,10,0)),__lv1026_1,__lv1026_2,__lv1026_3,__ia1026_7,(ints_get(s,16+(i),0)>=67108864?1:0))) :
    iterate(rs_fill,n,s,g,ints_get(s,4,0),262144+p)));


/// The source-owned public frame recipe has a shared 60-byte frame prefix,
/// a 17-byte region-descriptor width check, and a shared owner-extent guard.
/// All-scalar vectors use the shared prefix and guard, not region metadata checks.
fn rs_public_frame(s:ints,g:ints,at:int,p:int,n:int,variant:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = variant==1 ?
    iterate(rs_fill,24,iterate(rs_fill,60,s,g,at,262144+p),g,at+77,262144+p+60) :
    iterate(rs_fill,n,s,g,at,262144+p);
/// Save/restore the global owner base and extent in two explicit frame slots.
fn rs_region_pair(s:ints,o:int,x:int,load:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=-8*(x+1),op=load?139:137 in
    rs_put_i32(rs_s3(rs_put_i32(rs_s3(s,o,72,op,189),o+3,at),o+7,72,op,181),o+10,at-8);
/// Computes updated state for register-state write opcode continue.
fn rs_write_op_go(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,a:int,b:int,x:int,t:int,f66as:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==28 ? (let o__98099=262144+p,
        s1=rs_w4(rs_w4(rs_w4(s,o__98099,1480677697,1465276505,1293388620,74830469),o__98099+16,139955532,924618060,2010790221,-752267977),o__98099+32,2010724684,-886486737,2010724685,-745976537),
        s2=rs_w4(rs_w4(s1,o__98099+48,1222084940,-1991719287,-1527513910,1288079692),o__98099+64,-1527527031,1610254665,394873950,1103757644) in
    rs_s3(rs_w3(s2,o__98099+80,199971411,-1070506401,442),o__98099+92,0,201,195)) :
    op==29 ? (let o__97067=262144+p in rs_b2(rs_put_i32(rs_w4(rs_w4(s,o__97067,1480677697,1465276505,1976121676,-964081647),o__97067+16,-54032052,-1810913549,-1061810240,-1070529813),o__97067+32,131+240*256+x*65536+95*16777216),o__97067+36,94,80)) :
    op==24 ? (let o24=262144+p in rs_s3(rs_w3(rs_w4(rs_w4(s,o24,1480677697,-2058528679,1157856704,961134641),o24+16,1224965832,961136777,1224965833,961399177),o24+32,1292074696,21807497,-1054257728),o24+44,80,65,81)) :
    op==25 ? rs_s3(s,262144+p,88,90,80) :
    op==31 ? (let o31=262144+p in ints_set(rs_put_i32(rs_w4(s,o31,1096440152,-914012072,961022584,1090876369),o31+16,134526479),o31+20,80)) :
    op==23 ? rs_b2(rs_put_i32(s,262144+p,-768518055),262144+p+4,201,195) :
    op==22 ? ints_set(s,262144+p,81) :
    op==27 ? rs_emit_rodata_lea(s,p,x,ints_get(s,11,0)) :
    op==394 ? rs_b2(rs_s4(rs_s4(s,262144+p,94,95,184,5),262144+p+4,0,0,0,15),262144+p+8,5,80) :
    op==405 && dr==1 ? rs_b2(rs_s4(s,262144+p,94,95,72,139),262144+p+4,4,55) :
    op==406 && dr==1 ? rs_s3(rs_s4(s,262144+p,88,94,95,72),262144+p+4,137,4,55) :
    op==410 && dr==1 ? ints_set(rs_s4(s,262144+p,89,88,72,211),262144+p+4,248) :
    op>=417 && op<=418 ? rs_region_pair(s,262144+p,x,op==418) :
    op>=308 && op<=416 ? rs_emit_cli(s,262144+p,op) :
    rs_is_pin_op(op,x)==1 ? (op>=32&&op<=33 ? (x==0 ? ints_set(s,262144+p,op==32?83:91) : rs_b2(s,262144+p,65,(op==32?83:91)+x)) : rs_put_i32(s,262144+p,(x==0?72:76)+35584+(28+8*x)*65536+603979776)) :
    op==307 ? (let variant=ints_get(g,4+5*i+3,0),m=n-(variant==1?17:0) in rs_b1w(rs_public_frame(s,g,ints_get(s,4,0),p,n,variant),262144+p+m,232,ints_get(s,12,0)+22-(p+m+5))) :
    op==302 ? rs_b1w(rs_b1w(s,262144+p,184,b*256+x),262144+p+5,232,ints_get(s,12,0)+488-(p+10)) :
    (op==65 ? (((raw >> 24) & 1)==1 ? s : rs_b2(s,262144+p,106,a)) :
    op==66 ? (f66as==1 ? s : rs_emit_66_go(s,262144+p,a,b,dr,dr==2?1:0)) :
    op==167 && sk==1 && i>0 && rs_is_l12(s,g,i-1,ints_get(g,4+5*(i-1)+(0),0))==1 ? (dr==1 ? s : ints_set(s,262144+p,80)) :
    op==33 && sk==1 ? (a>=-128 && a<=127 ? rs_s4(s,262144+p,72,137,69,a<0?256+a:a) : rs_put_i32(rs_s3(s,262144+p,72,137,133),262144+p+3,a)) :
    sk==1 && (op!=40 || a!=0) && (op!=124 || (i>0 && ((ints_get(s,16+(i-1),0) >> 22) & 3)==2)) ? iterate(rs_fill,n-1,s,g,ints_get(s,4,0),262144+p) :
    op>=32&&op<=33 ? (a>=-128 && a<=127 ? ints_set(rs_b2(s,262144+p,op==33?143:255,op==33?69:117),262144+p+2,a<0?256+a:a) : rs_put_i32(rs_b2(s,262144+p,op==33?143:255,(op==33?69:117)+64),262144+p+2,a)) :
    op==40 || op==54 ? rs_emit_4054(s,p,a,t,op==54?1:0,sk) :
    (let __lv1029_0=262144+p,__lv1029_1=op==4 || op==5 || op==12 || op==13,__lv1029_2=__lv1029_1 ? ints_get(s,9,0) : 0,__lv1029_3=__lv1029_1 && raw>=67108864 ? 1 : 0,__lv1029_4=__lv1029_2<0 ? 256+__lv1029_2 : __lv1029_2 in
    rs_write_op_hi_go(s,i,g,op,raw,n,sk,dr,p,__lv1029_0,__lv1029_2,__lv1029_4,f66as,__lv1029_3,(op==4 || op==13) ? rs_p814(s,g,i,op) : 0)));

/// Computes updated state for register-state write opcode.
fn rs_write_op(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_write_op_go(s,i,g,op,raw,n,sk,dr,ints_get(s,5,0),ints_get(s,6,0),ints_get(s,7,0),ints_get(s,8,0),ints_get(s,10,0),op==66||op==83||op==126||op==167||op==5||op==12?((raw >> 25) & 1):0);
/// Emit CLI recipes using packed literal little-endian words; byte and offset semantics are unchanged.
fn rs_emit_cli(s:ints,o:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==308 ? rs_put_i32(s,o,1342671689) :
    op==310 ? rs_s3(rs_put_i32(rs_b2(s,o,95,184),o+2,231),o+6,15,5,80) :
    op==311 ? rs_s3(rs_put_i32(rs_b2(s,o,95,184),o+2,3),o+6,15,5,80) :
    op==312 ? rs_put_i32(rs_put_i32(s,o,828333658),o+4,1342508992) :
    op==313 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,1),o+8,15,5,80) :
    op==314 ? rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1213880897),o+4,51841),o+8,1599995914),o+12,65976),o+16,1342508800) :
    op==315 ? rs_s3(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1220555103),o+4,175701893),o+8,1933523785),o+12,1149978885),o+16,255,8,80) :
    op==316 ? rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1213620062),o+4,29025929),o+8,-1207959552),o+12,1),o+16,1348404495) :
    op==317 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,-2092409000),o+4,-1924392724),o+8,1293427788),o+12,826656905),o+16,-1065006894),o+20,-1304361351),o+24,-654882815),o+28,2745),o+32,1221734656),o+36,-1031736841),o+40,-922793680),o+44,1209043009),o+48,-311050107),o+52,1959953477),o+56,-922793721),o+60,755025473),o+64,1288079692),o+68,692898441),o+72,112834),o+76,84869120),o+80,415531848),o+84,80) :
    op==318 ? rs_s3(rs_s3(rs_put_i32(s,o,95969118),o+4,0,0,0),o+7,15,5,80) :
    op==319 ? ints_set(s,o,89) :
    op==320 ? rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,-1157680802),o+4,3),o+8,2275905),o+12,-951517184),o+16,-64),o+20,-919517697),o+24,2488),o+28,1342508800) :
    op==321 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,217),o+8,15,5,80) :
    op==322 ? ints_set(rs_put_i32(rs_put_i32(s,o,-1070506146),o+4,923055631),o+8,80) :
    op==323 ? rs_b2(rs_put_i32(rs_put_i32(s,o,-2007015848),o+4,-1240516860),o+8,192,80) :
    op==324 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,258),o+8,15,5,80) :
    op==325 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,263),o+8,15,5,80) :
    op==326 ? rs_s3(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1514231873),o+4,-1201709478),o+8,316),o+12,15,5,80) :
    op==327 ? rs_b2(rs_put_i32(rs_put_i32(s,o,632840030),o+4,251658241),o+8,5,80) :
    op==328 ? rs_put_i32(rs_put_i32(s,o,15032),o+4,1342508800) :
    op==329 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,59),o+8,15,5,80) :
    op==330 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,4044895),o+8,84869120),o+12,80) :
    op==331 ? rs_b2(rs_put_i32(rs_put_i32(s,o,-457679010),o+4,251658240),o+8,5,80) :
    op==332 ? rs_b2(rs_put_i32(rs_put_i32(s,o,565731166),o+4,251658240),o+8,5,80) :
    op==333 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,7),o+8,15,5,80) :
    op==334 ? rs_s3(rs_put_i32(rs_b2(s,o,95,184),o+2,80),o+6,15,5,80) :
    op==335 ? rs_b2(rs_put_i32(rs_put_i32(s,o,112746334),o+4,251658240),o+8,5,80) :
    op==336 ? rs_s3(rs_put_i32(rs_b2(s,o,95,184),o+2,74),o+6,15,5,80) :
    op==337 ? rs_s3(rs_put_i32(rs_b2(s,o,95,184),o+2,87),o+6,15,5,80) :
    op==338 ? rs_put_i32(rs_put_i32(s,o,14776),o+4,1342508800) :
    op==339 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1387814750),o+4,251658240),o+8,5,80) :
    op==340 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,89),o+8,15,5,80) :
    op==341 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,258),o+8,15,5,80) :
    op==342 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,263),o+8,15,5,80) :
    op==343 ? rs_s3(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1514231873),o+4,-1201709478),o+8,316),o+12,15,5,80) :
    op==344 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1236819806),o+4,251658240),o+8,5,80) :
    op==345 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1538809694),o+4,251658240),o+8,5,80) :
    op==346 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1522032478),o+4,251658240),o+8,5,80) :
    op==347 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,268),o+8,15,5,80) :
    op==348 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,17545311),o+8,84869120),o+12,80) :
    op==349 ? rs_put_i32(rs_put_i32(s,o,10168),o+4,1342508800) :
    op==350 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,8),o+8,15,5,80) :
    op==351 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1337483102),o+4,251658240),o+8,5,80) :
    op==352 ? rs_b2(rs_put_i32(rs_put_i32(s,o,599285598),o+4,251658240),o+8,5,80) :
    op==353 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1052270430),o+4,251658240),o+8,5,80) :
    op==354 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,18397279),o+8,84869120),o+12,80) :
    op==355 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,318),o+8,15,5,80) :
    op==356 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1303928670),o+4,251658240),o+8,5,80) :
    op==357 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1069047646),o+4,251658241),o+8,5,80) :
    op==358 ? rs_b2(rs_put_i32(rs_put_i32(s,o,196632414),o+4,251658240),o+8,5,80) :
    op==359 ? ints_set(rs_put_i32(rs_put_i32(s,o,1225231177),o+4,281494669),o+8,80) :
    op==360 ? rs_b2(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1480677697),o+4,1582979649),o+8,163118897),o+12,251658240),o+16,5,80) :
    op==361 ? rs_b2(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,-768516258),o+4,1171403077),o+8,-1648836559),o+12,251658240),o+16,5,80) :
    op==362 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,317),o+8,15,5,80) :
    op==363 ? rs_put_i32(rs_put_i32(s,o,27576),o+4,1342508800) :
    op==364 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1454923614),o+4,251658240),o+8,5,80) :
    op==365 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1488478046),o+4,251658240),o+8,5,80) :
    op==366 ? rs_b2(rs_put_i32(rs_put_i32(s,o,632840030),o+4,251658241),o+8,5,80) :
    op==367 ? rs_put_i32(rs_put_i32(s,o,14776),o+4,1342508800) :
    op==368 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,59),o+8,15,5,80) :
    op==369 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,4044895),o+8,84869120),o+12,80) :
    op==370 ? ints_set(rs_put_i32(rs_put_i32(s,o,5748831),o+4,84869120),o+8,80) :
    op==371 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1404591966),o+4,251658240),o+8,5,80) :
    op==372 ? ints_set(rs_put_i32(rs_put_i32(s,o,5552223),o+4,84869120),o+8,80) :
    op==373 ? rs_b2(rs_put_i32(rs_put_i32(s,o,364404574),o+4,251658240),o+8,5,80) :
    op==374 ? rs_b2(rs_put_i32(rs_put_i32(s,o,79191902),o+4,251658240),o+8,5,80) :
    op==375 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,72),o+8,15,5,80) :
    op==376 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,1161311),o+8,84869120),o+12,80) :
    op==377 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,1226847),o+8,84869120),o+12,80) :
    op==378 ? rs_b2(rs_put_i32(rs_put_i32(s,o,-1967628450),o+4,251658240),o+8,5,80) :
    op==379 ? ints_set(rs_put_i32(rs_put_i32(s,o,4962399),o+4,84869120),o+8,80) :
    op==380 ? rs_b2(rs_put_i32(rs_put_i32(s,o,1287151454),o+4,251658240),o+8,5,80) :
    op==381 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,92),o+8,15,5,80) :
    op==382 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,93),o+8,15,5,80) :
    op==383 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,94),o+8,15,5,80) :
    op==384 ? rs_b2(rs_put_i32(rs_put_i32(s,o,-1984405666),o+4,251658240),o+8,5,80) :
    op==385 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,18724959),o+8,84869120),o+12,80) :
    op==386 ? ints_set(rs_put_i32(rs_put_i32(s,o,6273119),o+4,84869120),o+8,80) :
    op==387 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,266),o+8,15,5,80) :
    op==388 ? ints_set(rs_put_i32(rs_put_i32(s,o,20101215),o+4,84869120),o+8,80) :
    op==389 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,16),o+8,15,5,80) :
    op==390 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,41),o+8,15,5,80) :
    op==391 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,42),o+8,15,5,80) :
    op==392 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,49),o+8,15,5,80) :
    op==393 ? rs_b2(rs_put_i32(rs_put_i32(s,o,850943838),o+4,251658240),o+8,5,80) :
    op==395 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,43),o+8,15,5,80) :
    op==396 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,7),o+8,15,5,80) :
    op==397 ? rs_s3(rs_put_i32(rs_put_i32(s,o,-1201709478),o+4,51),o+8,15,5,80) :
    op==398 ? rs_s3(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1514231873),o+4,-1201709478),o+8,55),o+12,15,5,80) :
    op==399 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,18921567),o+8,84869120),o+12,80) :
    op==400 ? rs_s3(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1514231873),o+4,-1201709478),o+8,54),o+12,15,5,80) :
    op==401 ? ints_set(rs_put_i32(rs_put_i32(s,o,19118175),o+4,84869120),o+8,80) :
    op==402 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,15317087),o+8,84869120),o+12,80) :
    op==403 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,15251551),o+8,84869120),o+12,80) :
    op==404 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,899167),o+8,84869120),o+12,80) :
    op==405 ? rs_s3(rs_put_i32(s,o,-1958191266),o+4,4,55,80) :
    op==406 ? rs_put_i32(rs_put_i32(s,o,1214209624),o+4,1345782921) :
    op==407 ? rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1465867865),o+4,-914011908),o+8,-1991765378),o+12,-373208886),o+16,-1521945853),o+20,-2083419832),o+24,-1527576607) :
    op==408 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,-2058856359),o+4,822375881),o+8,822537152),o+12,-235452206),o+16,80) :
    op==409 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,-768518055),o+4,1959363912),o+8,-235452413),o+12,82) :
    op==410 ? rs_b2(rs_put_i32(s,o,-750233511),o+4,248,80) :
    op==411 ? rs_b2(rs_put_i32(s,o,-146253735),o+4,225,82) :
    op==412 ? rs_b2(rs_put_i32(s,o,-146253735),o+4,233,82) :
    op==413 ? rs_put_i32(rs_put_i32(rs_put_i32(s,o,961042521),o+4,-1064169528),o+8,1354806799) :
    op==414 ? ints_set(rs_put_i32(rs_put_i32(s,o,4896863),o+4,84869120),o+8,80) :
    op==415 ? rs_b2(rs_put_i32(rs_put_i32(s,o,-1984405666),o+4,251658240),o+8,5,80) :
    op==416 ? ints_set(rs_put_i32(rs_put_i32(rs_put_i32(s,o,1582979649),o+4,17545311),o+8,84869120),o+12,80) :
    ints_set(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(rs_put_i32(s,o,-951558306),o+4,-64),o+8,-8042241),o+12,994647672),o+16,1209627455),o+20,343471749),o+24,16679240),o+28,1929379856),o+32,1418414347),o+36,-1070528257),o+40,839169551),o+44,80);
/// Computes updated state for register-state write continue.
fn rs_write_go(s:ints,i:int,g:ints,op:int,x:int,y:int,ref:int,raw:int,p:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sk==0 && ((op>=22 && op<=29) || op==31 || (op>=308 && op<=418) || op==32 || op==33 || op==124 || op==125 || op==126 || op==167 || op==172 || op==302 || op==81 || op==83) ?
      rs_write_op_go(s,i,g,op,raw,0,(op==33?sk:0),dr,p,op>=32 && op<=33 ? -8*(x+1) : x,op==302 ? (x+y<4 ? 4 : x+y) : y,x,0,op==83||op==126||op==167?((raw >> 25) & 1):0) :
    let cnt=ints_get(g,1,0),base=4+5*cnt,tb=base+4*op,t2=ints_get(g,tb+2,0),t3=ints_get(g,tb+3,0),
        at=base+ints_get(g,tb,0)+sk,n=ints_get(g,tb+1,0),
        frame=op==302 || op==307,tot=x+y<4 ? 4 : x+y,
        a=frame ? 8*tot : op==303 ? 8*x : op>=32 && op<=34 ? -8*(x+1) : x,
        b=frame ? tot : y,
        tref=op>=4 && op<=5 ? rs_tref(g,i,op,ref,cnt) : ref,
        p814=(op==4 || op==13) ? rs_p814(s,g,i,op) : 0,
        i32e=op==13 ? rs_is_i32e(s,g,i,op) : 0,
        jt=op==300 ? 16384 : op==301 ? 17408 : (t2>=0 || op==303 || i32e==1 ? (ints_get(s,16+(tref),0) & 2097151) : 0),
        bjb=op>=4 && op<=5 || op==12 || p814==1 || i32e==1,
        f124=(bjb || op==303) && raw>=67108864,
        sh=bjb && f124 ? 1 : 0,
        j=jt-p-(i32e==1?(sh==1?9:13):op==303?(sh==1?6:10):sh==1?(op==4 && p814==0?5:2):(p814==1?6:t2-sk+4)),
        t=(t3>=0 || op==303 || op==40 || op==54 ? (ints_get(s,16+(y),0) & 2097151) : 0)-p-(op==303?(x<=15?21:24)+(f124?0:4):t3-sk+4),
        f66as=op==66||op==83||op==126||op==167||op==5||op==12?((raw >> 25) & 1):0
    in (op==40 || op==54) && (sk==0 || (op==40 && a==0)) ? rs_write_op_go(s,i,g,op,raw,n,sk,dr,p,a,b,x,t,f66as) :
       rs_write_op_go(rs_s3(rs_s4(s,4,at,p,a,b),8,x,j,t),i,g,op,raw,n,sk,dr,p,a,b,x,t,f66as);
/// Computes updated state for register-state write.
fn rs_write(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,0)!=1 ? s :
    let raw=ints_get(s,16+(i),0),ib=4+5*i,op=ints_get(g,ib,0),p=(raw & 2097151),sk=((raw >> 21) & 1),dr=((raw >> 22) & 3) in
    op==65 ? (((raw >> 24) & 1)==1 ? s : rs_b2(s,262144+p,106,ints_get(g,ib+1,0))) :
    op==66 ? (((raw >> 25) & 1)==1 ? s : rs_emit_66_go(s,262144+p,ints_get(g,ib+1,0),ints_get(g,ib+2,0),dr,dr==2?1:0)) :
    rs_write_go(s,i,g,op,ints_get(g,ib+1,0),ints_get(g,ib+2,0),ints_get(g,ib+3,0),raw,p,sk,dr);

/// Computes updated state for register-state publish continue.
fn rs_publish_go(s:ints,entry:int,g:ints,pfrom:int,plen:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,0)!=1 || ints_get(s,1,0)<1 ? s :
    plen<0 || plen>1048576 || rbase+plen>1835008 ? rs_bad(s) :
    rs_s3((plen>0 ? iterate(rs_copy_pool,plen,s,g,pfrom,rbase) : s),1,rbase+(plen>0?plen:0),(ints_get(s,16+(entry),0) & 2097151),1);

/// Computes updated state for register-state publish.
fn rs_publish(s:ints,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pfrom=(4+5*ints_get(g,1,0))+2076 in
    rs_publish_go(s,entry,g,pfrom,ints_len(g)-pfrom,ints_get(s,11,0));

/// Computes updated state for register-state emit stub prolog.
fn rs_emit_stub_prolog(s:ints,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    rs_b1w(rs_s3(rs_w4(rs_w4(rs_w4(rs_w4(s,o,1213553217,-1047927415,1141434817,1288222223),o+16,13436045,1275068416,-1070480343,1239451977),o+32,-2092367735,-906032960,-1991969419,-393655863),o+48,-1958163969,-2092316156,-1991702296,1976141056),o+64,239,65,82),o+67,233,-538);


/// Computes updated state for register-state after span continue.
fn rs_after_span_go(s:ints,count:int,entry:int,g:ints,code_end:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rbase>1835008 ? rs_bad(s) :
    let y0=ints_get(s,13,0),y1=ints_get(s,14,0) in
    rs_publish(iterate(rs_write,count,rs_b2(rs_put_i32(rs_w4(rs_b2(rs_w3(rs_w4(rs_s3(rs_w4(rs_emit_stub_prolog((iterate(rs_emit_tramp,15,iterate(rs_emit_tramp,15,rs_emit_stub_load_trap(rs_emit_stub_load_trap(rs_put_i32(iterate(rs_emit_pin_ls,4,rs_b2(rs_put_i32(iterate(rs_emit_pin_ls,4,(rs_b2(s,11,rbase,code_end)),code_end,0),262144+code_end+16,609520968),262144+code_end+20,8,195),code_end+22,1),262144+code_end+38,-1009613496),code_end+42,(y0>=0?(ints_get(s,16+(y0),0) & 2097151):-1)),code_end+70,(y1>=0?(ints_get(s,16+(y1),0) & 2097151):-1)),code_end+98,code_end+42),code_end+293,code_end+70)),code_end+488),262144+code_end+560,71339340,2012232009,117738248,-121609400),262144+code_end+576,195,249,195),262144+code_end+579,608996168,1149978632,-1924394972,961086528),262144+code_end+595,-1995999248,-1023932660,-1023868912),262144+code_end+607,16,0),262144+code_end+609,608996168,1149978632,256380964,21545391),262144+code_end+625,-1038605244),262144+code_end+629,16,0),g),entry,g);

/// Computes updated state for register-state after span.
fn rs_after_span(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,0)!=1 ? s :
    let code_end=ints_get(s,1,0) in
    rs_after_span_go(s,count,entry,g,code_end,(let __ia1021_0=code_end+631 in let __lv1021_0=(__ia1021_0 & 15) in __lv1021_0==0 ? __ia1021_0 : __ia1021_0+(16-__lv1021_0)));
/// Computes updated state for register-state mark sh.
fn rs_mark_sh(s:ints,i:int,raw:int,jt:int,p:int,end_off:int,ok:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let j0=jt-p-end_off in ok==1 && j0>=-128 && j0<=127 ? rs_set2(s,16+i,raw+67108864,15,1) : s;

/// Computes updated state for register-state mark short.
fn rs_mark_short(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=ints_get(g,4+5*(i)+(0),0) in
    (op>13 && op!=303) || (op!=4 && op!=5 && op!=12 && op!=13 && op!=303) ? s :
    let raw=ints_get(s,16+(i),0),p=(raw & 2097151),count=ints_get(g,1,0) in
    raw>=67108864 ? s :
    op==303 ? (let y=ints_get(g,4+5*(i)+(2),0),x=ints_get(g,4+5*(i)+(1),0) in y<0 || y>=count || y==ints_get(s,13,0) || y==ints_get(s,14,0) ? s : rs_mark_sh(s,i,raw,(ints_get(s,16+(y),0) & 2097151),p,x<=15?25:28,1)) :
    let p814=(op==4 || op==13) ? rs_p814(s,g,i,op) : 0,i32e=op==13 ? rs_is_i32e(s,g,i,op) : 0,ref=ints_get(g,4+5*(i)+(3),0) in
    ref<0 || ref>=count || (op==13 && p814==0 && i32e==0) || (op==5 && (((raw >> 25) & 1)==1 || rs_is_and5(g,i,op,ref,count)==1)) ? s :
    rs_mark_sh(s,i,raw,(ints_get(s,16+(rs_tref(g,i,op,ref,count)),0) & 2097151),p,op==4||op==13?(p814==1?6:i32e==1?13:9):5,op==5||op==12||p814==1||i32e==1||((raw >> 21) & 1)==0?1:0);
/// Computes updated state for register-state reoff.
fn rs_reoff(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let raw=ints_get(s,16+(i),0),d=ints_get(s,1,0) in
    raw<67108864 || raw>=134217728 ? (d==0 ? s : ints_set(s,16+i,raw-d)) :
      (let op=ints_get(g,4+5*(i)+(0),0) in
       op==5 || op==12 ? rs_set2(s,16+i,(raw-d)+67108864,1,d+3) :
       op==4 || op==13 || op==303 ? rs_set2(s,16+i,(raw-d)+67108864,1,d+4) :
       (d==0 ? s : ints_set(s,16+i,raw-d)));
/// Updates state for register-state reoff fix.
fn rs_reoff_fix(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let oe=ints_get(s,15,0),dd=ints_get(s,1,0) in ints_set(s,1,oe-dd);
/// Computes updated state for register-state mark short wl.
fn rs_mark_short_wl(s:ints,k:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_mark_short(s,ints_get(s,1250000+k,0),g);
/// Computes updated state for register-state sh pass.
fn rs_sh_pass(s:ints,count:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,0)!=1 || ints_get(s,15,0)==0 ? s :
    let bc=ints_get(s,1249999,0),
        s_m=(bc<=65536 ? iterate(rs_mark_short_wl,bc,ints_set(s,15,0),g) : iterate(rs_mark_short,count,ints_set(s,15,0),g)) in
    ints_get(s_m,15,0)==0 ? s_m :
    rs_reoff_fix(iterate(rs_reoff,count,rs_set2(s_m,15,ints_get(s_m,1,0),1,0),g));
/// Updates state for register-state run passes.
fn rs_run_passes(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s0=iterate(rs_span,count,ints_set(rs_trap_best(iterate(rs_mark_tgt,count,rs_s4(ints_set(rs_b2(rs_s3(s,262140,0,-1,0),0,1,0),3,0),12,0,-1,-1,0),g),count),15,0),g)
    in rs_after_span(rs_sh_pass(rs_sh_pass(rs_sh_pass(ints_set(s0,15,1),count,g),count,g),count,g),count,entry,g);

/// Validate new geometry records against the exact current function frame.
fn rs_region_check(s:ints,i:int,g:ints,op:int) -> ints
 ensures ints_len(result)==ints_len(s)
 = ints_get(s,0,0)!=1?s:
   let p=4+5*i,x=ints_get(g,p+1,0),y=ints_get(g,p+2,0),f=ints_get(g,p+4,-1) in
   op==302||op==307?rs_s3(s,262140,x+y,f,0):
   x<4||x>=rs_tm(s)||(y|ints_get(g,p+3,0))!=0||x+2!=ints_get(s,262140,0)||f!=ints_get(s,262141,-2)||
   ints_get(s,262142,0)!=op-417?rs_bad(s):
   op==417?ints_set(s,262142,1):s;
/// Computes updated state for GS compiler lower record ops native.
fn gs_lower_record_ops_native(s:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(g,1,0),entry=ints_get(g,2,0),n0=ints_get(g,3,0),n=n0&65535,eff=n0>>16
    in (ints_len(s)!=2097152 && ints_len(s)!=4194304) || ints_len(g)>1048576 || ints_get(g,0,0)!=91001 || count<1 || count>200000 ||
    entry<0 || entry>=count || n<1 || n>(ints_len(s)==4194304 ? 8192 : 4095) || eff<0 || eff>16383 || (4+5*count)+1232>ints_len(g) ? s :
    ints_set(rs_run_passes(s,count,entry,g),4,eff);

