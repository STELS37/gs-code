// Reusable bounded x86 record-op lowering. Input contains typed operations
// and recipes, not target code. Registers rdi/rsi are owner and full byte
// extent; private vector ABI rdx, stack frame and rax/rdx value+status.
// Output [0]=receipt,[1]=bytes,[2]=entry, bytes in owner[1024...].
// Prototype regpin patch: pins local slots x=0..3 to rbx,r12,r13,r14.
fn rs_bad(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,0,0);
fn rs_get(s:ints,i:int) -> int = ints_get(s,i,0);
fn rs_rw(s:ints,i:int) -> int = rs_get(s,16+i);
fn rs_tok(g:ints,i:int,k:int) -> int = rs_get(g,4+5*i+k);
fn rs_is_pin_op(op:int,x:int) -> int = op>=32 && op<=34 && x>=0 && x<4 ? 1 : 0;
fn rs_tg(s:ints,i:int) -> int = rs_get(s,262144+i);
fn rs_is_and5(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && ref==i+2 && i+2<count && rs_get(g,b+5)==65 && rs_get(g,b+6)==0 && rs_get(g,b+10)==4 ? 1 : 0;
fn rs_pi(g:ints,i:int,op:int) -> int =
  let b=4+5*i in
  op==4 && i>=2 && rs_get(g,b-10)==5 && rs_get(g,b-7)==i && rs_get(g,b-5)==65 && rs_get(g,b-4)==0 ? i-3 : i-1;
fn rs_p814(s:ints,g:ints,i:int,op:int) -> int =
  op!=4 && op!=13 ? 0 : let pi=rs_pi(g,i,op) in pi>=0 ? ((rs_rw(s,pi) >> 24) & 1) : 0;
fn rs_hop(g:ints,r:int,c:int) -> int =
  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? rs_tok(g,r+1,3) : r;
fn rs_hop4(g:ints,r:int,c:int) -> int =
  let r1=rs_hop(g,r,c) in r1==r ? r :
  let r2=rs_hop(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop(g,r2,c) in r3==r2 ? r2 :
  rs_hop(g,r3,c);
fn rs_hop16(g:ints,r:int,c:int) -> int =
  let r1=rs_hop4(g,r,c) in r1==r ? r :
  let r2=rs_hop4(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop4(g,r2,c) in r3==r2 ? r2 :
  rs_hop4(g,r3,c);
fn rs_hop64(g:ints,r:int,c:int) -> int =
  let r1=rs_hop16(g,r,c) in r1==r ? r :
  let r2=rs_hop16(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop16(g,r2,c) in r3==r2 ? r2 :
  rs_hop16(g,r3,c);
fn rs_hop256(g:ints,r:int,c:int) -> int =
  let r1=rs_hop64(g,r,c) in r1==r ? r :
  let r2=rs_hop64(g,r1,c) in r2==r1 ? r1 :
  let r3=rs_hop64(g,r2,c) in r3==r2 ? r2 :
  rs_hop64(g,r3,c);
fn rs_tref(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && i>=2 && rs_get(g,b-10)==4 && rs_get(g,b-5)==65 && rs_get(g,b-4)==1 &&
  ref>=0 && ref+1<count && rs_tok(g,ref,0)==4 ? ref+1 :
  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;
fn rs_set_if(s:ints,c:bool,idx:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = c ? ints_set(s,idx,v) : s;
fn rs_trap_wl_add(s:ints,trap:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let old=rs_get(s,1048576+trap),s1=ints_set(s,1048576+trap,old+1) in
    old!=0 ? s1 :
    let wc=rs_get(s1,1249998) in
    wc<1024 ? rs_set2(s1,1248576+wc,trap,1249998,wc+1) : ints_set(s1,1249998,1025);
fn rs_br_wl_add(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bc=rs_get(s,1249999) in
    bc<65536 ? rs_set2(s,1250000+bc,i,1249999,bc+1) : ints_set(s,1249999,65537);
fn rs_mark_tgt(s:ints,i:int,g:ints) -> ints ensures ints_len(result)==ints_len(s) =
 let ib=4+5*i,op=rs_get(g,ib) in
 (op>13 ? (op!=40 && op!=54 && op!=303) : (op!=4 && op!=5 && op!=0 && op!=12 && op!=13)) ? s :
 let count=rs_get(g,1),ref=rs_get(g,ib+3),trap=rs_get(g,ib+2),tb=(4+5*count)+4*op,tref=(op>=4 && op<=5 ? rs_tref(g,i,op,ref,count) : ref) in
 let s1=rs_set_if(rs_set_if(s,(op!=5 || rs_is_and5(g,i,op,ref,count)==0) && rs_get(g,tb+2)>=0 && tref>=0 && tref<count,262144+tref,1),rs_get(g,tb+3)>=0 && trap>=0 && trap<count,262144+trap,1) in
 let s2=(op==4 || op==5 || op==12 || op==13 || op==303 ? rs_br_wl_add(s1,i) : s1) in
 op==303 && trap>=0 && trap<count ? rs_trap_wl_add(s2,trap) : s2;
fn rs_is_66_as_pair(s:ints,g:ints,i:int,count:int) -> int =
  i+2<count && rs_tg(s,i+1)==0 && rs_tg(s,i+2)==0 &&
  rs_tok(g,i+1,0)==66 && rs_tok(g,i+1,2)==0 &&
  rs_tok(g,i+1,1)>=0 && rs_tok(g,i+1,1)<=127 &&
  (rs_tok(g,i+2,0)==124 || rs_tok(g,i+2,0)==125) ? 1 : 0;
fn rs_p66as(s:ints,i:int) -> int = i>0 ? ((rs_rw(s,i-1) >> 25) & 1) : 0;
fn rs_is_l12(s:ints,g:ints,i:int,op:int) -> int = op==124 && i>=3 && rs_tok(g,i-1,0)==32 && rs_p66as(s,i)==1 ? 1 : 0;
fn rs_is_i32e(s:ints,g:ints,i:int,op:int) -> int = op==13 && i>0 && rs_tok(g,i-1,0)==114 && rs_p66as(s,i)==1 ? 1 : 0;
fn rs_span_end_wr(s:ints,i:int,h:int,ne:int,sk_out:int,f_drop:int,f_rcx:int,fl16:int,f_66_as:int,fcode:int,s15:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ne<0 ? rs_bad(s) :
    let s1=rs_set2(s,16+i,h+(sk_out==1?2097152:0)+(f_drop==1?4194304:0)+(f_rcx==1?8388608:0)+(fl16==1?16777216:0)+(f_66_as==1?33554432:0)+fcode*67108864,1,h+ne) in
    rs_get(s1,15)==s15 ? s1 : ints_set(s1,15,s15);

fn rs_ne_val(g:ints,i:int,op:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,f_prev:int,praw:int,p_81_4:int,mode:int,sum124:int) -> int
  = let x=op==66 || op==40 || op==54 ? rs_tok(g,i,1) : 0 in
    mode==1 ? 13 : mode==2 ? 6-f_drop : mode==3 ? 0 : f_66_as==1 ? (op==5 ? 2 : 0) : p_66_as==1 ? (op==126 ? 6-f_drop : (sum124==1 ? 4 : 5)) : op==124 && f_drop==0 ? (f_prev==1 && ((praw >> 22) & 3)!=2 ? 4 : 5) : op==125 && f_drop==0 && f_prev==0 ? 5 : (op==66 && rs_tok(g,i,2)==0 && x>=0 && x<=127 ? (x==0 ? 2 : f_rcx==1 ? 3 : f_drop==1 ? 5 : 2) : ne0-(f_rcx+f_drop))-f_prev-(7*f_81_4)-(3*p_81_4)-((op==40 || op==54) && f_prev==0 ? (x==0 ? (op==54 ? 8 : 6) : x>=1 && x<=127 ? 2 : 0) : 0);
fn rs_span_end_ne_go(s:ints,g:ints,i:int,op:int,h:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,sk_out:int,fcode:int,fold124:int,sum124:int,dead:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d1=(dead & 1),
        f_prev=(dead >> 1),
        praw=op==124 && f_drop==0 && f_prev==1 && i>0 ? rs_rw(s,i-1) : 0,
        pl12=op==167 && i>0 && rs_is_l12(s,g,i-1,rs_tok(g,i-1,0))==1 && f_prev==1 && f_66_as==0 ? 1 : 0,
        fld=(fold124 & 1),
        mode=fold124>=4 ? 1 : fold124>=2 ? 2 : fld==1 ? 3 : 0
    in rs_span_end_wr(s,i,h,d1==1 ? 0 : rs_ne_val(g,i,op,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,f_prev,praw,(op==4||op==13 ? rs_p814(s,g,i,op) : 0),mode,sum124)-2*pl12,sk_out,f_drop,f_rcx,(f_81_4==1||d1==1)?1:0,f_66_as,fcode,fld==1?sum124:(op==66 && f_66_as==1?rs_get(s,15):0));
fn rs_span_end_b(s:ints,g:ints,i:int,op:int,h:int,count:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,praw:int,f_prev:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let l12=op==124 ? rs_is_l12(s,g,i,op) : 0,
        i32e=op==13 ? rs_is_i32e(s,g,i,op) : 0,
        p124=p_66_as==1 && l12==0,
        o124=op==124 && p124,
        acc=o124 ? rs_get(s,15) : 0,
        sum124=acc+(p124 ? rs_tok(g,i-1,1) : 0),
        fold124=o124 ? (rs_is_66_as_pair(s,g,i,count)==1 && rs_tok(g,i+2,0)==124 && sum124+rs_tok(g,i+1,1)<=127 ? 1 : 0) : 0,
        sk_out=i32e==1 ? 0 : fold124==1 ? (p_66_as==1 ? ((praw >> 21) & 1) : 0) : (op==66 && f_66_as==1 && i>0 && rs_tok(g,i-1,0)==124 && ((praw >> 21) & 1)==1 && praw>=67108864 && (praw >> 26)==1 ? 1 : f_prev),
        fcode=fold124==1 ? 1 : (acc>0 ? sum124+1 : 0),
        jtdead=(op!=65 && op!=5) ? 0 : let b=4+5*i in (op==65 && i>=1 && rs_get(g,b-5)==4 && rs_get(g,b+1)==1 && i+1<count && rs_tref(g,i+1,rs_get(g,b+5),rs_get(g,b+8),count)!=rs_get(g,b+8)) || (op==5 && rs_is_and5(g,i,op,rs_tok(g,i,3),count)==1) || (op==65 && rs_get(g,b+1)==0 && i>=1 && i+1<count && rs_get(g,b-5)==5 && rs_get(g,b-2)==i+1 && rs_get(g,b+5)==4) ? 1 : 0
    in rs_span_end_ne_go(s,g,i,op,h,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,sk_out,fcode,fold124+2*l12+4*i32e,sum124,jtdead+2*f_prev);

fn rs_span_go2(s:ints,i:int,g:ints,op:int,h:int,count:int,ne0:int,f_66_as:int,can_nxt:int,nop:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f_rcx=f_66_as==0 && op==66 && (nop==54 || (nop>=70 && nop<=90 && nop!=80) || (nop>=106 && nop<=108) || (nop>=113 && nop<=114) || (nop>=124 && nop<=137)) ? 1 : 0,
        f_81_4=op>=81 && op<=89 && ((nop==4 || nop==13) || (i+3<count && rs_tg(s,i+3)==0 && rs_is_and5(g,i+1,nop,rs_tok(g,i+1,3),count)==1)) ? 1 : 0,
        f_drop=f_66_as==0 && f_81_4==0 && f_rcx==0 && can_nxt==1 && rs_is_pin_op(op,x)!=1 && (op==27 || op==29 || op==34 || op==40 || op==66 || op==69 || (op>=70 && op<=90 && op!=80) || (op>=106 && op<=108) || op>=113 && op<=114 || (op>=124 && op<=137) || op==167 || op>=172 && op<=173 || op==303) && ((rs_is_pin_op(nop,rs_tok(g,i+1,1))!=1 && (nop==4 || nop==13 || nop==26 || nop==34 || nop==40 || nop==69 || nop==80 || nop==167 || nop>=172 && nop<=173 || nop==305) && (nop!=26 || i+2<count)) || (op!=124 && op!=125 && (nop==124 || rs_is_66_as_pair(s,g,i,count)==1))) ? 1 : 0
    in (let praw__97065=i>0 ? rs_rw(s,i-1) : 0 in
    rs_span_end_b(s,g,i,op,h,count,ne0,f_66_as,f_rcx,f_81_4,f_drop,op>=124 && op<=126 && rs_p66as(s,i)==1 ? 1 : 0,praw__97065,(praw__97065 & 16777215)>=4194304 ? 1 : 0));

fn rs_f66as_calc(s:ints,i:int,g:ints,op:int,count:int,ref:int,trap:int,x:int,nop:int) -> int =
  op!=167 && op!=66 && op!=5 && op!=126 && op!=32 && op!=83 && op!=85 && op!=114 ? 0 :
  let p66=rs_p66as(s,i),pop=p66==1 ? rs_tok(g,i-1,0) : -1 in
  (op==167 && nop==54) || (op==66 && ((trap==0 && x>=0 && x<=127 && (nop>=124&&nop<=125 || (nop==126 && x==4))) || (let b=4+5*i in
  i+6<count && rs_get(g,b+1)==-2147483648 && rs_get(g,b+2)==-1 &&
  rs_get(g,b+5)==83 && rs_get(g,b+10)==32 &&
  rs_get(g,b+15)==66 && rs_get(g,b+16)==2147483647 &&
  rs_get(g,b+20)==85 && rs_get(g,b+25)==114 && rs_get(g,b+30)==13 &&
  rs_tg(s,i+1)+rs_tg(s,i+2)+rs_tg(s,i+3)+rs_tg(s,i+4)+rs_tg(s,i+5)+rs_tg(s,i+6)==0 ? 1 : 0)==1)) || (op==5 && ref==i+2 && i+1<count && rs_tok(g,i+1,0)==65) || (p66==1 && ((op==126 && i+2<count && rs_tg(s,i+2)==0 && nop==32 && rs_tok(g,i+1,1)==1 && rs_tok(g,i+2,0)==124) || (op==32 && (pop==126 || pop==83)) || op==83 || (op==66 && pop==32) || op==85 || op==114)) ? 1 : 0;


fn rs_span_chk(s:ints,i:int,g:ints,op:int,at:int,n:int,j:int,t:int,h:int,count:int,ref:int,trap:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let nt=((op<22 || op>31 || op==26 || op==30) && (op<308 || op>394)) ? 1 : 0,
        f302=op==302 || op==307 ? 1 : 0,
        el=(op==28 ? 95 : op==24 ? 47 : op==31 ? 21 : op==25 ? 3 : op==23 ? 6 : op==22 ? 1 : op==29 ? 38 : op==27 ? 8 : op==308 ? 4 : op==309 ? 45 : op==310 ? 9 : op==311 ? 9 : op==312 ? 8 : op==313 ? 11 : op==314 ? 20 : op==315 ? 19 : op==316 ? 20 : op==317 ? 85 : op==318 ? 10 : op==319 ? 1 : op==320 ? 32 : op==321 ? 11 : op==322 ? 9 : op==323 ? 10 : op==324 ? 11 : op==325 ? 11 : op==326 ? 15 : op==327 ? 10 : op==328 ? 8 : op==329 ? 11 : op==330 ? 13 : op==331 ? 10 : op==332 ? 10 : op==333 ? 11 : op==334 ? 9 : op==335 ? 10 : op==336 ? 9 : op==337 ? 9 : op==338 ? 8 : op==339 ? 10 : op==340 ? 11 : op==341 ? 11 : op==342 ? 11 : op==343 ? 15 : op==344 ? 10 : op==345 ? 10 : op==346 ? 10 : op==347 ? 11 : op==348 ? 13 : op==349 ? 8 : op==350 ? 11 : op==351 ? 10 : op==352 ? 10 : op==353 ? 10 : op==354 ? 13 : op==355 ? 11 : op==356 ? 10 : op==357 ? 10 : op==358 ? 10 : op==359 ? 9 : op==360 ? 18 : op==361 ? 18 : op==362 ? 11 : op==363 ? 8 : op==364 ? 10 : op==365 ? 10 : op==366 ? 10 : op==367 ? 8 : op==368 ? 11 : op==369 ? 13 : op==370 ? 9 : op==371 ? 10 : op==372 ? 9 : op==373 ? 10 : op==374 ? 10 : op==375 ? 11 : op==376 ? 13 : op==377 ? 13 : op==378 ? 10 : op==379 ? 9 : op==380 ? 10 : op==381 ? 11 : op==382 ? 11 : op==383 ? 11 : op==384 ? 10 : op==385 ? 13 : op==386 ? 9 : op==387 ? 11 : op==388 ? 9 : op==389 ? 11 : op==390 ? 11 : op==391 ? 11 : op==392 ? 11 : op==393||op==394 ? 10 : op==65 ? 2 : op==66 ? (trap==0 ? (x==0 ? 3 : 6) : (trap==-1 && x<0 ? 8 : 11)) : op==307 ? n+5 : op==302 ? 10 : op==303 ? (x<=15 ? 26 : 29) : rs_is_pin_op(op,x)==1 ? (op>=32&&op<=33 ? (x==0 ? 1 : 2) : 4) : op>=32&&op<=33 && x>=4 && x<=15 ? 3 : n),
        ne0=op==303 && (trap==rs_get(s,13) || trap==rs_get(s,14)) ? (x>=1 && x<=15 ? 16 : 23) : el
    in op<0 || op>394 || h<0 || h+el>=1835008 ||
       ((f302==1 || op==303) && (x<1 || x>24)) ||
       (f302==1 && (trap<0 || trap>1024)) ||
       (op>=32 && op<=34 && (x<0 || x>1024)) ||
       ((op==40 || op==54) && (x<0 || x>10100)) ||
       (nt==1 && ((at<1232 || n<0 || n>128 || (4+5*count)+at+n>ints_len(g)) ||
        (j>=0 && op!=300 && op!=301 && (ref<0 || ref>=count || j+4>n)) ||
        (t>=0 && (trap<0 || trap>=count || t+4>n)))) ? rs_bad(s) :
    (let can_nxt__97069=i+1<count && rs_tg(s,i+1)==0 ? 1 : 0,
        nop=can_nxt__97069==1 ? rs_tok(g,i+1,0) : -1,
        f_66_as=rs_f66as_calc(s,i,g,op,count,ref,trap,x,nop)
    in rs_span_go2(s,i,g,op,h,count,ne0,f_66_as,can_nxt__97069,nop,x));
fn rs_span(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let count=rs_get(g,1),ib=4+5*i,op=rs_get(g,ib),h=rs_get(s,1) in
    op>=22 && op<=31 && op!=26 && op!=27 && op!=29 && op!=30 ?
      (let ne0=(op==28 ? 95 : op==24 ? 47 : op==31 ? 21 : op==25 ? 3 : op==23 ? 6 : 1) in
       h<0 || h+ne0>=1835008 ? rs_bad(s) :
       let fp=(i>0 && (rs_rw(s,i-1) & 16777215)>=4194304 ? 1 : 0) in
       rs_span_end_ne_go(s,g,i,op,h,ne0,0,0,0,0,0,fp,0,0,0,2*fp)) :
    let tb=(4+5*count)+4*op in
    rs_span_chk(s,i,g,op,rs_get(g,tb),rs_get(g,tb+1),rs_get(g,tb+2),rs_get(g,tb+3),h,count,rs_get(g,ib+3),rs_get(g,ib+2),rs_get(g,ib+1));

fn rs_byte(x:int,i:int) -> int =
  let y=(x<(-2147483648) || x>2147483647 ? 0 : x) in
  ((y >> (i*8)) & 255);
fn rs_piece_s(s:ints,w:int) -> int =
  w< -20 ? -1 :
  w>= -4 ? rs_byte(rs_get(s,6),-w-1) :
  w>= -8 ? rs_byte(rs_get(s,7),-w-5) :
  w>= -12 ? rs_byte(rs_get(s,8),-w-9) :
  w>= -16 ? rs_byte(rs_get(s,9),-w-13) :
  rs_byte(rs_get(s,10),-w-17);

fn rs_fill(s:ints,i:int,g:ints,at:int,dst:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = (let w=rs_get(g,at+i) in
     w>=0 ? (w>255 ? rs_bad(s) : ints_set(s,dst+i,w)) :
     let v=rs_piece_s(s,w) in v<0 || v>255 ? rs_bad(s) : ints_set(s,dst+i,v));
fn rs_emit_pin_ls(s:ints,i:int,p:int,ld:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_put_i32(s,262144+p+i*4,(i==0?72:76)+(ld==1?139:137)*256+(93+8*i)*65536+(-8-8*i)*16777216);
fn rs_s3(s:ints,o:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(rs_b2(s,o,a,b),o+2,c);
fn rs_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(rs_s3(s,o,a,b,c),o+3,d);
fn rs_set2(s:ints,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,a,b),c,d);
fn rs_b2(s:ints,o:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_set2(s,o,a,o+1,b);
fn rs_b1w(s:ints,o:int,a:int,v:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_put_i32(ints_set(s,o,a),o+1,v);
fn rs_w1b(s:ints,o:int,v:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(rs_put_i32(s,o,v),o+4,b);
fn rs_w2(s:ints,o:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_put_i32(rs_put_i32(s,o,a),o+4,b);
fn rs_w3(s:ints,o:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_put_i32(rs_w2(s,o,a,b),o+8,c);
fn rs_w4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_w2(rs_w2(s,o,a,b),o+8,c,d);
fn rs_emit_stub_load_trap(s:ints,p:int,tgt:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s1=iterate(rs_emit_pin_ls,4,s,p,1),o=262144+p+16 in
    tgt<0 ? ints_set(s1,o,195) :
    rs_w3(s1,o,1976730952,-379993343,tgt-(p+28));
fn rs_emit_tramp(s:ints,k:int,base:int,lt_off:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=k+1,p=base+13*k,o=262144+p in
    rs_b1w(rs_w2(s,o,-2092410047,1396768964+8*x*256),o+8,233,lt_off-(p+13));
fn rs_trap_best_wl_one(s:ints,y:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c0=rs_get(s,15),y0=rs_get(s,13),c1=rs_get(s,12),y1=rs_get(s,14) in
    c>c0 || (c==c0 && y<y0) ? rs_s4(s,12,c0>c1 || (c0==c1 && y0<y1)?c0:c1,y,c0>c1 || (c0==c1 && y0<y1)?y0:y1,c) :
    c>c1 || (c==c1 && y<y1) ? rs_set2(s,12,c,14,y) : s;
fn rs_trap_best0(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=rs_get(s,1048576+i) in
    c==0 ? s : rs_trap_best_wl_one(s,i,c);
fn rs_trap_best_wl(s:ints,k:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=rs_get(s,1248576+k),c=rs_get(s,1048576+y) in
    c==0 ? s : rs_trap_best_wl_one(s,y,c);
fn rs_trap_best(s:ints,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let wc=rs_get(s,1249998) in
    wc<=1024 ? iterate(rs_trap_best_wl,wc,s) : iterate(rs_trap_best0,count,s);

fn rs_emit_rodata_lea(s:ints,p:int,x:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=(rbase+x)-(p+7),b=262144+p in
    let b0=rs_byte(d,0) in rs_w2(s,b,363848+(b0>=128?b0-256:b0)*16777216,rs_byte(d,1)+rs_byte(d,2)*256+rs_byte(d,3)*65536+1342177280);

fn rs_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,262144+to+i,rs_get(g,from+i));

fn rs_put_i32(s:ints,b:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=(x<(-2147483648) || x>2147483647 ? 0 : x) in
    rs_s4(s,b,(y & 255),((y >> 8) & 255),((y >> 16) & 255),((y >> 24) & 255));
fn rs_dr_set(s:ints,o:int,dr:int,want:int,off:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = dr==want ? ints_set(s,o+off,v) : s;
fn rs_emit_66_go(s:ints,o:int,a:int,b:int,dr:int,rcx:int) -> ints ensures ints_len(result)==ints_len(s) =
 b==0 && a>=0 && a<=127 && (dr==0 || (dr==2 && a>=1)) ? rs_dr_set(rs_b2(s,o,106,a),o,dr,2,2,89) :
 (let s1=b==0 ? (a==0 ? rs_b2(s,o,49,192+9*rcx) : rs_b1w(s,o,184+rcx,a)) : b==-1 && a<0 ? rs_put_i32(rs_put_i32(s,o,12633928+rcx*65536),o+3,a) : rs_w2(rs_b2(s,o,72,184+rcx),o+2,a,b) in dr==0 ? ints_set(s1,o+(b==0 ? (a==0 ? 2 : 5) : (b==-1 && a<0 ? 7 : 10)),80) : s1);

fn rs_emit_as_imm(s:ints,p:int,sub:int,imm:int,dr:int,sk:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,
        m1=sk==1?(sub==1?1355349832:1354825544):dr==0?(sub==1?604831560:604307272):(sub==1?-922793896:-1057011624),
        m2=sk==1?(sub==1?15237960:12616520)+imm*16777216:dr==0?(sub==1?606896968:604275528):(sub==1?-394049448:-1065138088),
        b=sk==1?80:imm in
    imm==1 ? rs_put_i32(s,o,m1) : rs_w1b(s,o,m2,b);
fn rs_emit_8183(s:ints,p:int,m:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    rs_w3(s,o,961042521,m,1354806799);
fn rs_emit_arr_tail(s:ints,o:int,t:int,is_st:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s2=rs_put_i32(rs_w1b(rs_put_i32(s,o,71339340),o+4,267401545,135),o+9,t) in
    is_st==1 ? rs_s3(s2,o+13,137,12,7) : rs_put_i32(s2,o+13,1342637195);
fn rs_emit_4054(s:ints,p:int,a:int,t:int,is54:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,off=a==0?(is54==1?2:3):a>=1&&a<=127?7+is54:9+is54,dt=a==0?(is54==1?8:6):a>=1&&a<=127?2:0 in
    rs_emit_arr_tail((is54==0 ? (a==0 ? rs_put_i32(s,o,12618072) : a>=1 && a<=127 ? rs_w2(s,o,1220577624,49283+a*65536) : rs_put_i32(rs_w1b(s,o,1220577624,5),o+5,a)) : (a==0 ? rs_b2(s,o,89,88) : a>=1 && a<=127 ? rs_w2(s,o,-1064740775,12616520+a*16777216) : rs_put_i32(rs_b2(rs_put_i32(s,o,-1064740775),o+4,72,5),o+6,a))),o+off,t+dt,is54);
fn rs_303_tail(s3:ints,o:int,p:int,t:int,k:int,is_t0:int,is_t1:int,stub_save:int,sh:int) -> ints ensures ints_len(result)==ints_len(s3) = (is_t0==1 || is_t1==1) ? ints_set(rs_b1w(s3,o+17,232,(is_t0==1?stub_save+42:stub_save+70)-(p+22)),o+22,80) : sh==1 ? rs_s3(rs_b1w(s3,o+k,232,(stub_save+22)-(p+k+5)),o+k+5,117,t<0?256+t:t,80) : ints_set(rs_put_i32(rs_put_i32(rs_b1w(s3,o+k,232,(stub_save+22)-(p+k+5)),o+k+5,34063),o+k+7,t),o+k+11,80);
fn rs_emit_303_go(s2:ints,o:int,p:int,x:int,a:int,t:int,is_t0:int,is_t1:int,sp:int,stub_save:int,sh:int) -> ints
  ensures ints_len(result)==ints_len(s2)
  = (is_t0==1 || is_t1==1) && x>=1 && sp==1 ? ints_set(rs_b1w(s2,o+10,232,((is_t0==1?stub_save+98:stub_save+293)+13*(x-1))-(p+15)),o+15,80) :
    rs_303_tail(sp==1 ? rs_put_i32(s2,o+10,12878664+a*16777216) : rs_put_i32(rs_put_i32(s2,o+10,12878152),o+13,a),o,p,t,sp==1?14:17,is_t0,is_t1,stub_save,sh);

fn rs_jcc_inv(pop:int) -> int =
  pop>=81 && pop<=82 ? 86-pop : pop==83 ? 13 : pop==84 ? 3 : pop==85 ? 14 : pop==86 ? 6 : pop==87 ? 15 : pop==88 ? 7 : 12;
fn rs_jcc_dir(pop:int) -> int =
  let c=rs_jcc_inv(pop) in (c & 1)==0 ? c+1 : c-1;




fn rs_emit_4(s:ints,o:int,j:int,jb:int,p814:int,sh:int,jcc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = p814==1 ? (sh==1 ? rs_b2(s,o,112+jcc,jb) : rs_put_i32(rs_b2(s,o,15,128+jcc),o+2,j)) :
              (sh==1 ? rs_w1b(s,o,1958774104,jb) : rs_put_i32(rs_w1b(s,o,264275288,132),o+5,j));


fn rs_write_op_hi_go(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,o:int,j:int,jb:int,f66as:int,sh:int,p814:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pop=p814==1 ? rs_tok(g,rs_pi(g,i,op),0) : 0,jcc=p814==1 ? (op==13 ? rs_jcc_dir(pop) : rs_jcc_inv(pop)) : 5 in
    f66as==1 && (op==83 || op==126 || op==167) ? s :
    op==4 || (op==13 && p814==1) ? rs_emit_4(s,o,j,jb,p814,sh,jcc) :
    op==5 || op==12 ? (op==5 && rs_is_and5(g,i,op,rs_tok(g,i,3),rs_get(g,1))==1 ? s :
    f66as==1 || sh==1 ? rs_b2(s,o,235,f66as==1?2:jb) : rs_b1w(s,o,233,j)) :
    op==13 && rs_is_i32e(s,g,i,op)==1 ? (let s1__97059=rs_put_i32(s,o,-933017512) in
    sh==1 ? rs_w1b(s1__97059,o+4,1976056136,jb) :
            rs_put_i32(rs_w1b(s1__97059,o+4,264780104,133),o+9,j)) :
    op==83 && ((raw >> 24) & 1)==0 ? rs_emit_8183(s,p,-1063514168) :
    op==126 ? (let q=262144+p in rs_p66as(s,i)==1 ? rs_dr_set(rs_w1b(s,q,-524203944,2),q,dr,0,5,80) : rs_s3(rs_put_i32(s,q,256399449),q+4,175,193,80)) :
    op==167 ? rs_put_i32(s,o,1354795352) :
    op==172 ? rs_w1b(s,o,-1067235240,80) :
    (op>=124&&op<=125 ? (op==124 && (rs_is_l12(s,g,i,op))==1 ? rs_dr_set(rs_w1b(s,262144+p,76366168,132),262144+p,dr,0,5,80) :
    (rs_p66as(s,i))==1 ? (let __lv1028_0=op==124?(raw<67108864?0:(raw >> 26)):0 in
    __lv1028_0==1 ? s : rs_emit_as_imm(s,p,op-124,__lv1028_0>1?__lv1028_0-1:rs_tok(g,i-1,1),dr,((rs_rw(s,i-1) >> 21) & 1))) :
    op==124 && sk==1 ? rs_put_i32(s,262144+p,dr==0?604242248:-939440039) :
    dr==0 && sk==0 ? rs_w1b(s,262144+p,op==124?201410649:204032089,36) :
    ints_set(rs_w1b(s,262144+p,op==124?21518425:692607065,200),262144+p+5,80)) : (op==26 ? ints_set(s,262144+p,88) :
    op>=81 && op<=89 && (((raw >> 24) & 1))==1 ? (sk==1 ? rs_put_i32(s,262144+p,-935770024) : rs_w1b(s,262144+p,961042521,200)) :
    op==81 ? rs_emit_8183(s,p,-1064038456) :
    op==303 ? (let __ia1026_3=rs_get(s,6), __ia1026_6=rs_tok(g,i,2), __ia1026_7=rs_get(s,12) in let __lv1026_0=262144+p,__lv1026_1=__ia1026_6==rs_get(s,13)?1:0,__lv1026_2=__lv1026_1==0 && __ia1026_6==rs_get(s,14)?1:0,__lv1026_3=__ia1026_3<=127?1:0,__lv1026_4=rs_b1w(rs_b1w(s,__lv1026_0,232,__ia1026_7-(p+5)),__lv1026_0+5,232,(rs_get(s,9))) in
 rs_emit_303_go(__lv1026_4,__lv1026_0,p,(rs_get(s,8)),__ia1026_3,(rs_get(s,10)),__lv1026_1,__lv1026_2,__lv1026_3,__ia1026_7,(rs_rw(s,i)>=67108864?1:0))) :
    iterate(rs_fill,n,s,g,rs_get(s,4),262144+p)));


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
    op==27 ? rs_emit_rodata_lea(s,p,x,rs_get(s,11)) :
    op==394 ? rs_b2(rs_s4(rs_s4(s,262144+p,94,95,184,5),262144+p+4,0,0,0,15),262144+p+8,5,80) :
    op>=308 && op<=393 ? rs_emit_cli(s,262144+p,op) :
    rs_is_pin_op(op,x)==1 ? (op>=32&&op<=33 ? (x==0 ? ints_set(s,262144+p,op==32?83:91) : rs_b2(s,262144+p,65,(op==32?83:91)+x)) : rs_put_i32(s,262144+p,(x==0?72:76)+35584+(28+8*x)*65536+603979776)) :
    op==307 ? rs_b1w(iterate(rs_fill,n,s,g,rs_get(s,4),262144+p),262144+p+n,232,rs_get(s,12)+22-(p+n+5)) :
    op==302 ? rs_b1w(rs_b1w(s,262144+p,184,b*256+x),262144+p+5,232,rs_get(s,12)+488-(p+10)) :
    (op==65 ? (((raw >> 24) & 1)==1 ? s : rs_b2(s,262144+p,106,a)) :
    op==66 ? (f66as==1 ? s : rs_emit_66_go(s,262144+p,a,b,dr,dr==2?1:0)) :
    op==167 && sk==1 && i>0 && rs_is_l12(s,g,i-1,rs_tok(g,i-1,0))==1 ? (dr==1 ? s : ints_set(s,262144+p,80)) :
    sk==1 && (op!=124 || (i>0 && ((rs_rw(s,i-1) >> 22) & 3)==2)) ? iterate(rs_fill,n-1,s,g,rs_get(s,4),262144+p) :
    op>=32&&op<=33 ? (a>=-128 && a<=127 ? ints_set(rs_b2(s,262144+p,op==33?143:255,op==33?69:117),262144+p+2,a<0?256+a:a) : rs_put_i32(rs_b2(s,262144+p,op==33?143:255,(op==33?69:117)+64),262144+p+2,a)) :
    op==40 || op==54 ? rs_emit_4054(s,p,a,t,op==54?1:0) :
    (let __lv1029_0=262144+p,__lv1029_1=op==4 || op==5 || op==12 || op==13,__lv1029_2=__lv1029_1 ? rs_get(s,9) : 0,__lv1029_3=__lv1029_1 && raw>=67108864 ? 1 : 0,__lv1029_4=__lv1029_2<0 ? 256+__lv1029_2 : __lv1029_2 in
    rs_write_op_hi_go(s,i,g,op,raw,n,sk,dr,p,__lv1029_0,__lv1029_2,__lv1029_4,f66as,__lv1029_3,(op==4 || op==13) ? rs_p814(s,g,i,op) : 0)));

fn rs_write_op(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_write_op_go(s,i,g,op,raw,n,sk,dr,rs_get(s,5),rs_get(s,6),rs_get(s,7),rs_get(s,8),rs_get(s,10),op==66||op==83||op==126||op==167||op==5||op==12?((raw >> 25) & 1):0);
fn rs_emit_cli(s:ints,o:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==308 ? rs_s4(s,o,73,139,7,80) :
    op==310 ? rs_s3(rs_s4(rs_b2(s,o,95,184),o+2,231,0,0,0),o+6,15,5,80) :
    op==311 ? rs_s3(rs_s4(rs_b2(s,o,95,184),o+2,3,0,0,0),o+6,15,5,80) :
    op==312 ? rs_s4(rs_s4(s,o,90,94,95,49),o+4,192,15,5,80) :
    op==313 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,1,0,0,0),o+8,15,5,80) :
    op==314 ? rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(s,o,65,90,90,72),o+4,129,202,0,0),o+8,10,0,94,95),o+12,184,1,1,0),o+16,0,15,5,80) :
    op==315 ? rs_s3(rs_s4(rs_s4(rs_s4(rs_s4(s,o,95,49,192,72),o+4,133,255,120,10),o+8,73,59,63,115),o+12,5,73,139,68),o+16,255,8,80) :
    op==316 ? rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(s,o,94,95,86,72),o+4,137,230,186,1),o+8,0,0,0,184),o+12,1,0,0,0),o+16,15,5,95,80) :
    op==317 ? ints_set(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(s,o,88,95,72,131),o+4,236,24,76,141),o+8,76,36,24,77),o+12,137,200,69,49),o+16,210,72,133,192),o+20,121,6,65,178),o+24,1,72,247,216),o+28,185,10,0,0),o+32,0,49,210,72),o+36,247,241,128,194),o+40,48,73,255,200),o+44,65,136,16,72),o+48,133,192,117,237),o+52,69,132,210,116),o+56,7,73,255,200),o+60,65,198,0,45),o+64,76,137,198,76),o+68,137,202,76,41),o+72,194,184,1,0),o+76,0,0,15,5),o+80,72,131,196,24),o+84,80) :
    op==318 ? rs_s3(rs_s3(rs_s4(s,o,94,95,184,5),o+4,0,0,0),o+7,15,5,80) :
    op==319 ? ints_set(s,o,89) :
    op==320 ? rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(s,o,94,49,255,186),o+4,3,0,0,0),o+8,65,186,34,0),o+12,0,0,73,199),o+16,192,255,255,255),o+20,255,69,49,201),o+24,184,9,0,0),o+28,0,15,5,80) :
    op==321 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,217,0,0,0),o+8,15,5,80) :
    op==322 ? ints_set(rs_s4(rs_s4(s,o,94,95,49,192),o+4,15,182,4,55),o+8,80) :
    op==323 ? rs_b2(rs_s4(rs_s4(s,o,88,94,95,136),o+4,4,55,15,182),o+8,192,80) :
    op==324 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,2,1,0,0),o+8,15,5,80) :
    op==325 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,7,1,0,0),o+8,15,5,80) :
    op==326 ? rs_s3(rs_s4(rs_s4(rs_s4(s,o,65,88,65,90),o+4,90,94,95,184),o+8,60,1,0,0),o+12,15,5,80) :
    op==327 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,37),o+4,1,0,0,15),o+8,5,80) :
    op==328 ? rs_s4(rs_s4(s,o,184,58,0,0),o+4,0,15,5,80) :
    op==329 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,59,0,0,0),o+8,15,5,80) :
    op==330 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,61,0),o+8,0,0,15,5),o+12,80) :
    op==331 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,228),o+4,0,0,0,15),o+8,5,80) :
    op==332 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,33),o+4,0,0,0,15),o+8,5,80) :
    op==333 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,7,0,0,0),o+8,15,5,80) :
    op==334 ? rs_s3(rs_s4(rs_b2(s,o,95,184),o+2,80,0,0,0),o+6,15,5,80) :
    op==335 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,6),o+4,0,0,0,15),o+8,5,80) :
    op==336 ? rs_s3(rs_s4(rs_b2(s,o,95,184),o+2,74,0,0,0),o+6,15,5,80) :
    op==337 ? rs_s3(rs_s4(rs_b2(s,o,95,184),o+2,87,0,0,0),o+6,15,5,80) :
    op==338 ? rs_s4(rs_s4(s,o,184,57,0,0),o+4,0,15,5,80) :
    op==339 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,82),o+4,0,0,0,15),o+8,5,80) :
    op==340 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,89,0,0,0),o+8,15,5,80) :
    op==341 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,2,1,0,0),o+8,15,5,80) :
    op==342 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,7,1,0,0),o+8,15,5,80) :
    op==343 ? rs_s3(rs_s4(rs_s4(rs_s4(s,o,65,88,65,90),o+4,90,94,95,184),o+8,60,1,0,0),o+12,15,5,80) :
    op==344 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,73),o+4,0,0,0,15),o+8,5,80) :
    op==345 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,91),o+4,0,0,0,15),o+8,5,80) :
    op==346 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,90),o+4,0,0,0,15),o+8,5,80) :
    op==347 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,12,1,0,0),o+8,15,5,80) :
    op==348 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,11,1),o+8,0,0,15,5),o+12,80) :
    op==349 ? rs_s4(rs_s4(s,o,184,39,0,0),o+4,0,15,5,80) :
    op==350 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,8,0,0,0),o+8,15,5,80) :
    op==351 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,79),o+4,0,0,0,15),o+8,5,80) :
    op==352 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,35),o+4,0,0,0,15),o+8,5,80) :
    op==353 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,62),o+4,0,0,0,15),o+8,5,80) :
    op==354 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,24,1),o+8,0,0,15,5),o+12,80) :
    op==355 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,62,1,0,0),o+8,15,5,80) :
    op==356 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,77),o+4,0,0,0,15),o+8,5,80) :
    op==357 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,63),o+4,1,0,0,15),o+8,5,80) :
    op==358 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,11),o+4,0,0,0,15),o+8,5,80) :
    op==359 ? ints_set(rs_s4(rs_s4(s,o,73,139,7,73),o+4,141,68,199,16),o+8,80) :
    op==360 ? rs_b2(rs_s4(rs_s4(rs_s4(rs_s4(s,o,65,89,65,88),o+4,65,90,90,94),o+8,49,255,184,9),o+12,0,0,0,15),o+16,5,80) :
    op==361 ? rs_b2(rs_s4(rs_s4(rs_s4(rs_s4(s,o,94,95,49,210),o+4,69,49,210,69),o+8,49,192,184,157),o+12,0,0,0,15),o+16,5,80) :
    op==362 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,61,1,0,0),o+8,15,5,80) :
    op==363 ? rs_s4(rs_s4(s,o,184,107,0,0),o+4,0,15,5,80) :
    op==364 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,86),o+4,0,0,0,15),o+8,5,80) :
    op==365 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,88),o+4,0,0,0,15),o+8,5,80) :
    op==366 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,37),o+4,1,0,0,15),o+8,5,80) :
    op==367 ? rs_s4(rs_s4(s,o,184,57,0,0),o+4,0,15,5,80) :
    op==368 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,59,0,0,0),o+8,15,5,80) :
    op==369 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,61,0),o+8,0,0,15,5),o+12,80) :
    op==370 ? ints_set(rs_s4(rs_s4(s,o,95,184,87,0),o+4,0,0,15,5),o+8,80) :
    op==371 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,83),o+4,0,0,0,15),o+8,5,80) :
    op==372 ? ints_set(rs_s4(rs_s4(s,o,95,184,84,0),o+4,0,0,15,5),o+8,80) :
    op==373 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,21),o+4,0,0,0,15),o+8,5,80) :
    op==374 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,4),o+4,0,0,0,15),o+8,5,80) :
    op==375 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,72,0,0,0),o+8,15,5,80) :
    op==376 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,17,0),o+8,0,0,15,5),o+12,80) :
    op==377 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,18,0),o+8,0,0,15,5),o+12,80) :
    op==378 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,138),o+4,0,0,0,15),o+8,5,80) :
    op==379 ? ints_set(rs_s4(rs_s4(s,o,95,184,75,0),o+4,0,0,15,5),o+8,80) :
    op==380 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,76),o+4,0,0,0,15),o+8,5,80) :
    op==381 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,92,0,0,0),o+8,15,5,80) :
    op==382 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,93,0,0,0),o+8,15,5,80) :
    op==383 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,94,0,0,0),o+8,15,5,80) :
    op==384 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,137),o+4,0,0,0,15),o+8,5,80) :
    op==385 ? ints_set(rs_s4(rs_s4(rs_s4(s,o,65,90,90,94),o+4,95,184,29,1),o+8,0,0,15,5),o+12,80) :
    op==386 ? ints_set(rs_s4(rs_s4(s,o,95,184,95,0),o+4,0,0,15,5),o+8,80) :
    op==387 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,10,1,0,0),o+8,15,5,80) :
    op==388 ? ints_set(rs_s4(rs_s4(s,o,95,184,50,1),o+4,0,0,15,5),o+8,80) :
    op==389 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,16,0,0,0),o+8,15,5,80) :
    op==390 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,41,0,0,0),o+8,15,5,80) :
    op==391 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,42,0,0,0),o+8,15,5,80) :
    op==392 ? rs_s3(rs_s4(rs_s4(s,o,90,94,95,184),o+4,49,0,0,0),o+8,15,5,80) :
    op==393 ? rs_b2(rs_s4(rs_s4(s,o,94,95,184,50),o+4,0,0,0,15),o+8,5,80) :
    ints_set(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(rs_s4(s,o,94,95,72,199),o+4,192,255,255,255),o+8,255,72,133,255),o+12,120,30,73,59),o+16,63,115,25,72),o+20,133,246,120,20),o+24,72,129,254,0),o+28,16,0,0,115),o+32,11,73,139,84),o+36,255,8,49,192),o+40,15,182,4,50),o+44,80);
fn rs_write_go(s:ints,i:int,g:ints,op:int,x:int,y:int,ref:int,raw:int,p:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sk==0 && ((op>=22 && op<=29) || op==31 || (op>=308 && op<=394) || op==32 || op==33 || op==124 || op==125 || op==126 || op==167 || op==172 || op==302 || op==81 || op==83) ?
      rs_write_op_go(s,i,g,op,raw,0,0,dr,p,op>=32 && op<=33 ? -8*(x+1) : x,op==302 ? (x+y<4 ? 4 : x+y) : y,x,0,op==83||op==126||op==167?((raw >> 25) & 1):0) :
    let cnt=rs_get(g,1),base=4+5*cnt,tb=base+4*op,t2=rs_get(g,tb+2),t3=rs_get(g,tb+3),
        at=base+rs_get(g,tb)+sk,n=rs_get(g,tb+1),
        frame=op==302 || op==307,tot=x+y<4 ? 4 : x+y,
        a=frame ? 8*tot : op==303 ? 8*x : op>=32 && op<=34 ? -8*(x+1) : x,
        b=frame ? tot : y,
        tref=op>=4 && op<=5 ? rs_tref(g,i,op,ref,cnt) : ref,
        p814=(op==4 || op==13) ? rs_p814(s,g,i,op) : 0,
        i32e=op==13 ? rs_is_i32e(s,g,i,op) : 0,
        jt=op==300 ? 16384 : op==301 ? 17408 : (t2>=0 || op==303 || i32e==1 ? (rs_rw(s,tref) & 2097151) : 0),
        bjb=op>=4 && op<=5 || op==12 || p814==1 || i32e==1,
        f124=(bjb || op==303) && raw>=67108864,
        sh=bjb && f124 ? 1 : 0,
        j=jt-p-(i32e==1?(sh==1?9:13):op==303?(sh==1?6:10):sh==1?(op==4 && p814==0?5:2):(p814==1?6:t2-sk+4)),
        t=(t3>=0 || op==303 || op==40 || op==54 ? (rs_rw(s,y) & 2097151) : 0)-p-(op==303?(x<=15?21:24)+(f124?0:4):t3-sk+4),
        f66as=op==66||op==83||op==126||op==167||op==5||op==12?((raw >> 25) & 1):0
    in (op==40 || op==54) && sk==0 ? rs_write_op_go(s,i,g,op,raw,n,0,dr,p,a,b,x,t,f66as) :
       rs_write_op_go(rs_s3(rs_s4(s,4,at,p,a,b),8,x,j,t),i,g,op,raw,n,sk,dr,p,a,b,x,t,f66as);
fn rs_write(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let raw=rs_rw(s,i),ib=4+5*i,op=rs_get(g,ib),p=(raw & 2097151),sk=((raw >> 21) & 1),dr=((raw >> 22) & 3) in
    op==65 ? (((raw >> 24) & 1)==1 ? s : rs_b2(s,262144+p,106,rs_get(g,ib+1))) :
    op==66 ? (((raw >> 25) & 1)==1 ? s : rs_emit_66_go(s,262144+p,rs_get(g,ib+1),rs_get(g,ib+2),dr,dr==2?1:0)) :
    rs_write_go(s,i,g,op,rs_get(g,ib+1),rs_get(g,ib+2),rs_get(g,ib+3),raw,p,sk,dr);

fn rs_publish_go(s:ints,entry:int,g:ints,pfrom:int,plen:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 || rs_get(s,1)<1 ? s :
    plen<0 || plen>524288 || rbase+plen>1835008 ? rs_bad(s) :
    rs_s3((plen>0 ? iterate(rs_copy_pool,plen,s,g,pfrom,rbase) : s),1,rbase+(plen>0?plen:0),(rs_rw(s,entry) & 2097151),1);

fn rs_publish(s:ints,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pfrom=(4+5*rs_get(g,1))+2076 in
    rs_publish_go(s,entry,g,pfrom,ints_len(g)-pfrom,rs_get(s,11));

fn rs_emit_stub_prolog(s:ints,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    rs_b1w(rs_s3(rs_w4(rs_w4(rs_w4(rs_w4(s,o,1213553217,-1047927415,1141434817,1288222223),o+16,13436045,1275068416,-1070480343,1239451977),o+32,-2092367735,-906032960,-1991969419,-393655863),o+48,-1958163969,-2092316156,-1991702296,1976141056),o+64,239,65,82),o+67,233,-538);


// Inlined-loop register-pinning pass (pure GS, offset-preserving in-place rewrite).
// Uses scratch region s[1835008..1836999] (outside rs_publish_go's 1835008 ceiling).
// Maps hot loop locals: r8=q (counter), r9=k (limit), r10=acc (accum), r11=cap0 (optional).
// Scratch ALU: rax (top expr value), rcx (imm64 / rhs). ZERO push/pop, ZERO memory in hot loop.
fn rl_wb(s:ints,pos:int,b:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(s,1835008+pos,b);
fn rl_w32(s:ints,pos:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = rs_put_i32(s,1835008+pos,v);
fn rl_out(s:ints,pos:int,b:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(rl_wb(s,pos,b),1836000,pos+1);
fn rl_o2(s:ints,a:int,b:int) -> ints ensures ints_len(result)==ints_len(s) =
  let p=rs_get(s,1836000) in ints_set(rl_wb(rl_wb(s,p,a),p+1,b),1836000,p+2);
fn rl_o3(s:ints,a:int,b:int,c:int) -> ints ensures ints_len(result)==ints_len(s) =
  let p=rs_get(s,1836000) in ints_set(rl_wb(rl_wb(rl_wb(s,p,a),p+1,b),p+2,c),1836000,p+3);
fn rl_o4(s:ints,a:int,b:int,c:int,d:int) -> ints ensures ints_len(result)==ints_len(s) =
  let p=rs_get(s,1836000) in ints_set(rl_wb(rl_wb(rl_wb(rl_wb(s,p,a),p+1,b),p+2,c),p+3,d),1836000,p+4);
fn rl_oi32(s:ints,v:int) -> ints ensures ints_len(result)==ints_len(s) =
  let p=rs_get(s,1836000) in ints_set(rl_w32(s,p,v),1836000,p+4);

// mov r{8+ri}, slot (where ri in 0..3)
fn rl_load_slot(s:ints,ri:int,slot:int) -> ints ensures ints_len(result)==ints_len(s) =
  slot<0 ? s :
  slot<4 ?
    (let rex=slot==0 ? 73 : 77,
         modrm=slot==0 ? (216+8*ri) : (224+8*(slot-1)+ri) in
     rl_o3(s,rex,137,slot==0 ? (216+ri) : (192+8*(4+slot-1)+ri))) :
  (let disp=-8*(slot+1) in
   disp>=-128 && disp<=127 ?
     rl_o4(s,76,139,69+8*ri,disp & 255) :
     rl_oi32(rl_o3(s,76,139,133+8*ri),disp));

// mov slot, r{8+ri} (where ri in 0..3)
fn rl_store_slot(s:ints,ri:int,slot:int) -> ints ensures ints_len(result)==ints_len(s) =
  slot<0 ? s :
  slot<4 ?
    (let rex=slot==0 ? 76 : 77,
         modrm=slot==0 ? (195+8*ri) : (196+(slot-1)+8*ri) in
     rl_o3(s,rex,137,modrm)) :
  (let disp=-8*(slot+1) in
   disp>=-128 && disp<=127 ?
     rl_o4(s,76,137,69+8*ri,disp & 255) :
     rl_oi32(rl_o3(s,76,137,133+8*ri),disp));

fn rl_rx(s:ints,opc:int,m:int) -> ints ensures ints_len(result)==ints_len(s) =
  rs_get(s,1836010)>0 ? rl_o2(s,opc,m) : rl_o3(s,72,opc,m);
fn rl_im32(s:ints,opc:int,m8:int,lo:int) -> ints ensures ints_len(result)==ints_len(s) =
  let w=rs_get(s,1836010)==0 in
  lo>=-128 && lo<=127 ? (w ? rl_o4(s,72,131,m8,lo & 255) : rl_o3(s,131,m8,lo & 255)) :
  rl_oi32(w ? rl_o2(s,72,opc) : rl_out(s,rs_get(s,1836000),opc),lo);
fn rl_mov_rax_r(s:ints,ri:int) -> ints ensures ints_len(result)==ints_len(s) =
  rl_o3(s,rs_get(s,1836010)>0 ? 68 : 76,137,192+8*ri);
fn rl_mov_rax_imm(s:ints,lo:int,hi:int) -> ints ensures ints_len(result)==ints_len(s) =
  hi==0 && lo==0 ? rl_o2(s,49,192) :
  hi==0 && lo>0 ? rl_oi32(rl_o3(s,72,199,192),lo) :
  rl_oi32(rl_oi32(rl_o2(s,72,184),lo),hi);
fn rl_mov_rcx_imm(s:ints,lo:int,hi:int) -> ints ensures ints_len(result)==ints_len(s) =
  rl_oi32(rl_oi32(rl_o2(s,72,185),lo),hi);
fn rl_alu_r(s:ints,op:int,ri:int) -> ints ensures ints_len(result)==ints_len(s) =
  let rx=rs_get(s,1836010)>0 ? 68 : 76, rb=rs_get(s,1836010)>0 ? 65 : 73 in
  op==124 ? rl_o3(s,rx,1,192+8*ri) :
  op==125 ? rl_o3(s,rx,41,192+8*ri) :
  op==126 ? rl_o4(s,rb,15,175,192+ri) :
  op==127 || op==135 ? rl_o3(s,rx,33,192+8*ri) :
  op==128 || op==136 ? rl_o3(s,rx,9,192+8*ri) :
  op==129 || op==137 ? rl_o3(s,rx,49,192+8*ri) : ints_set(s,1836001,0);
fn rl_alu_imm32(s:ints,op:int,lo:int) -> ints ensures ints_len(result)==ints_len(s) =
  op==124 ? rl_im32(s,5,192,lo) :
  op==125 ? rl_im32(s,45,232,lo) :
  op==126 ? (lo==2 ? rl_o3(s,72,1,192) : lo==3 ? rl_o4(s,72,141,4,64) : lo==5 ? rl_o4(s,72,141,4,128) : lo==9 ? rl_o4(s,72,141,4,192) : rl_oi32(rl_o3(s,72,105,192),lo)) :
  op==127 || op==135 ? (lo>=0 ? rl_im32(s,37,224,lo) : rl_oi32(rl_o2(s,72,37),lo)) :
  op==128 || op==136 ? rl_im32(s,13,200,lo) :
  op==129 || op==137 ? rl_im32(s,53,240,lo) : ints_set(s,1836001,0);
fn rl_alu_rsi(s:ints,op:int) -> ints ensures ints_len(result)==ints_len(s) =
  op==124 ? rl_rx(s,1,240) : op==125 ? rl_rx(s,41,240) :
  op==126 ? (rs_get(s,1836010)>0 ? rl_o3(s,15,175,198) : rl_o4(s,72,15,175,198)) :
  op==127 || op==135 ? rl_rx(s,33,240) : op==128 || op==136 ? rl_rx(s,9,240) :
  op==129 || op==137 ? rl_rx(s,49,240) : ints_set(s,1836001,0);
fn rl_sub_rsi_rax(s:ints) -> ints ensures ints_len(result)==ints_len(s) = rl_rx(rl_rx(s,247,216),1,240);
fn rl_has_k(s:ints,n:int,k:int) -> int =
  (n>0 && rs_get(s,1836020)==k) || (n>1 && rs_get(s,1836023)==k) ||
  (n>2 && rs_get(s,1836026)==k) || (n>3 && rs_get(s,1836029)==k) ||
  (n>4 && rs_get(s,1836032)==k) ? 1 : 0;
fn rl_alu_rdi(s:ints,op:int) -> ints ensures ints_len(result)==ints_len(s) =
  op==124 ? rl_rx(s,1,248) : op==125 ? rl_rx(s,41,248) :
  op==126 ? (rs_get(s,1836010)>0 ? rl_o3(s,15,175,199) : rl_o4(s,72,15,175,199)) :
  op==127 || op==135 ? rl_rx(s,33,248) : op==128 || op==136 ? rl_rx(s,9,248) :
  op==129 || op==137 ? rl_rx(s,49,248) : ints_set(s,1836001,0);
fn rl_sub_rdi_rax(s:ints) -> ints ensures ints_len(result)==ints_len(s) = rl_rx(rl_rx(s,247,216),1,248);
fn rl_spill_rax(s:ints,sp:int) -> ints ensures ints_len(result)==ints_len(s) =
  sp<=0 || rs_get(s,1836020+3*(sp-1))!=3 ? s :
  sp>6 ? ints_set(s,1836001,0) :
  rl_has_k(s,sp-1,4)==0 ? ints_set(rl_rx(s,137,198),1836020+3*(sp-1),4) :
  rl_has_k(s,sp-1,5)==0 ? ints_set(rl_rx(s,137,199),1836020+3*(sp-1),5) :
  ints_set(s,1836001,0);
fn rl_alu_rcx(s:ints,op:int) -> ints ensures ints_len(result)==ints_len(s) =
  op==124 ? rl_rx(s,1,200) : op==125 ? rl_rx(s,41,200) :
  op==126 ? (rs_get(s,1836010)>0 ? rl_o3(s,15,175,193) : rl_o4(s,72,15,175,193)) :
  op==127 || op==135 ? rl_rx(s,33,200) : op==128 || op==136 ? rl_rx(s,9,200) :
  op==129 || op==137 ? rl_rx(s,49,200) : ints_set(s,1836001,0);
fn rl_alu_imm(s:ints,op:int,lo:int,hi:int) -> ints ensures ints_len(result)==ints_len(s) =
  let rm=rs_get(s,1836010) in
  rm>0 && op==126 ? (let lm=(lo & rm) in lm==2 ? rl_o2(s,1,192) : lm==3 ? rl_o3(s,141,4,64) : lm==5 ? rl_o3(s,141,4,128) : lm==9 ? rl_o3(s,141,4,192) : rl_oi32(rl_o2(s,105,192),lm)) :
  (hi==0 && lo>=0) || (hi==-1 && lo<0) ? rl_alu_imm32(s,op,lo) :
  rs_get(s,1836007)==1 && lo==rs_get(s,1836008) && hi==rs_get(s,1836009) ? rl_alu_rcx(s,op) :
  rl_alu_rcx(rl_mov_rcx_imm(s,lo,hi),op);
fn rl_is_comm(op:int) -> int = op==124 || op==126 || op==127 || op==128 || op==129 || op==135 || op==136 || op==137 ? 1 : 0;
fn rl_is_alu(op:int) -> int = op>=124 && op<=129 || op>=135 && op<=137 ? 1 : 0;
fn rl_slot_reg(s:ints,slot:int) -> int =
  slot==rs_get(s,1836002) ? 0 :
  slot==rs_get(s,1836003) ? 1 :
  slot==rs_get(s,1836004) ? 2 :
  slot==rs_get(s,1836005) ? 3 : -1;

// Virtual RPN stack at s[1836020 + 3*sp ..]: (kind, lo, hi). kind: 1=reg(0..3), 2=imm, 3=rax.
// Top index stored at s[1836006].
fn rl_push(s:ints,k:int,lo:int,hi:int) -> ints ensures ints_len(result)==ints_len(s) =
  let sp=rs_get(s,1836006) in
  sp>=12 ? ints_set(s,1836001,0) :
  ints_set(rs_s3(s,1836020+3*sp,k,lo,hi),1836006,sp+1);

fn rl_emit_bin(s:ints,op:int,ak:int,al:int,ah:int,bk:int,bl:int,bh:int) -> ints
 ensures ints_len(result)==ints_len(s) =
  ak==3 && bk==1 ? rl_push(rl_alu_r(s,op,bl),3,0,0) :
  ak==3 && bk==2 ? rl_push(rl_alu_imm(s,op,bl,bh),3,0,0) :
  ak==1 && bk==3 && rl_is_comm(op)==1 ? rl_push(rl_alu_r(s,op,al),3,0,0) :
  ak==2 && bk==3 && rl_is_comm(op)==1 ? rl_push(rl_alu_imm(s,op,al,ah),3,0,0) :
  ak==1 && bk==1 ? rl_push(op==124 ? rl_o4(s,rs_get(s,1836010)>0 ? 67 : 75,141,4,8*bl+al) : rl_alu_r(rl_mov_rax_r(s,al),op,bl),3,0,0) :
  ak==1 && bk==2 ? rl_push(rl_alu_imm(rl_mov_rax_r(s,al),op,bl,bh),3,0,0) :
  ak==2 && bk==1 && rl_is_comm(op)==1 ? rl_push(rl_alu_imm(rl_mov_rax_r(s,bl),op,al,ah),3,0,0) :
  ak==4 && bk==3 && rl_is_comm(op)==1 ? rl_push(rl_alu_rsi(s,op),3,0,0) :
  ak==4 && bk==3 && op==125 ? rl_push(rl_sub_rsi_rax(s),3,0,0) :
  ak==3 && bk==4 ? rl_push(rl_alu_rsi(s,op),3,0,0) :
  ak==4 && bk==1 ? rl_push(rl_alu_r(rl_rx(s,137,240),op,bl),3,0,0) :
  ak==4 && bk==2 ? rl_push(rl_alu_imm(rl_rx(s,137,240),op,bl,bh),3,0,0) :
  ak==1 && bk==4 && rl_is_comm(op)==1 ? rl_push(rl_alu_rsi(rl_mov_rax_r(s,al),op),3,0,0) :
  ak==5 && bk==3 && rl_is_comm(op)==1 ? rl_push(rl_alu_rdi(s,op),3,0,0) :
  ak==5 && bk==3 && op==125 ? rl_push(rl_sub_rdi_rax(s),3,0,0) :
  ak==3 && bk==5 ? rl_push(rl_alu_rdi(s,op),3,0,0) :
  ak==5 && bk==4 && rl_is_comm(op)==1 ? rl_push(rl_alu_rsi(rl_rx(s,137,248),op),3,0,0) :
  ak==4 && bk==5 && rl_is_comm(op)==1 ? rl_push(rl_alu_rdi(rl_rx(s,137,240),op),3,0,0) :
  ak==5 && bk==1 ? rl_push(rl_alu_r(rl_rx(s,137,248),op,bl),3,0,0) :
  ak==5 && bk==2 ? rl_push(rl_alu_imm(rl_rx(s,137,248),op,bl,bh),3,0,0) :
  ak==1 && bk==5 && rl_is_comm(op)==1 ? rl_push(rl_alu_rdi(rl_mov_rax_r(s,al),op),3,0,0) :
  ints_set(s,1836001,0);


fn rl_eq1(g:ints,a:int,b:int) -> int =
  rs_tok(g,a,0)==rs_tok(g,b,0) && rs_tok(g,a,1)==rs_tok(g,b,1) && rs_tok(g,a,2)==rs_tok(g,b,2) ? 1 : 0;
fn rl_eq2(g:ints,a:int,b:int) -> int =
  rl_eq1(g,a,b)==1 && rl_eq1(g,a+1,b+1)==1 ? 1 : 0;
fn rl_eq_seg(g:ints,a:int,b:int,h:int) -> int =
  rl_eq2(g,a,b)==1 && (h<4 || rl_eq2(g,a+2,b+2)==1) &&
  (h<6 || rl_eq2(g,a+4,b+4)==1) && (h<8 || rl_eq2(g,a+6,b+6)==1) &&
  (h<10 || rl_eq2(g,a+8,b+8)==1) && (h<12 || rl_eq2(g,a+10,b+10)==1) ? 1 : 0;
fn rl_xor_ok(g:ints,b0:int,elen:int,idx:int,h:int) -> int =
  idx-h<0 || idx+h+2>=elen ? 0 :
  (rs_tok(g,b0+idx+h+1,0)!=127 && rs_tok(g,b0+idx+h+1,0)!=135) ? 0 :
  rs_tok(g,b0+idx+h+2,0)!=125 ? 0 :
  rl_eq_seg(g,b0+idx-h,b0+idx+1,h)==1 ? h : 0;
fn rl_find_xor(g:ints,b0:int,elen:int,idx:int) -> int =
  let op=rs_tok(g,b0+idx,0) in
  op!=128 && op!=136 ? 0 :
  let h=rl_xor_ok(g,b0,elen,idx,2) in h>0 ? h :
  let h=rl_xor_ok(g,b0,elen,idx,4) in h>0 ? h :
  let h=rl_xor_ok(g,b0,elen,idx,6) in h>0 ? h :
  let h=rl_xor_ok(g,b0,elen,idx,8) in h>0 ? h :
  let h=rl_xor_ok(g,b0,elen,idx,10) in h>0 ? h :
  rl_xor_ok(g,b0,elen,idx,12);
fn rl_xor_clr(s:ints,idx:int) -> ints ensures ints_len(result)==ints_len(s) =
  ints_set(s,1836100+idx,0);
fn rl_xor_mark(s:ints,idx:int,g:ints,b0:int,elen:int) -> ints ensures ints_len(result)==ints_len(s) =
  let sk=rs_get(s,1836013) in
  sk>0 ? ints_set(ints_set(s,1836013,sk-1),1836100+idx,2) :
  let h=rl_find_xor(g,b0,elen,idx) in
  h==0 ? s :
  ints_set(ints_set(s,1836013,h+2),1836100+idx,1);
fn rl_step(s:ints,idx:int,g:ints,b0:int) -> ints ensures ints_len(result)==ints_len(s) =
  rs_get(s,1836001)==0 ? s :
  let fl=rs_get(s,1836100+idx) in
  fl==2 ? s :
  let ti=b0+idx,op=(fl==1 ? 129 : rs_tok(g,ti,0)) in
  false ? ints_set(s,1836001,0) :
  op==32 ? (let r=rl_slot_reg(s,rs_tok(g,ti,1)) in r<0 ? ints_set(s,1836001,0) : rl_push(s,1,r,0)) :
  op==66 ? rl_push(s,2,rs_tok(g,ti,1),rs_tok(g,ti,2)) :
  rl_is_alu(op)==1 ?
    (let sp=rs_get(s,1836006) in
     sp<2 ? ints_set(s,1836001,0) :
     let ao=1836020+3*(sp-2),bo=1836020+3*(sp-1),
         s_sp=(rs_get(s,ao)!=3 && rs_get(s,bo)!=3 && sp>=3 ? rl_spill_rax(s,sp-2) : s) in
     rs_get(s_sp,1836001)==0 ? s_sp :
     rl_emit_bin(ints_set(s_sp,1836006,sp-2),op,rs_get(s_sp,ao),rs_get(s_sp,ao+1),rs_get(s_sp,ao+2),rs_get(s_sp,bo),rs_get(s_sp,bo+1),rs_get(s_sp,bo+2))) :
  ints_set(s,1836001,0);

fn rl_find_cap(old:int,idx:int,g:ints,b0:int,q:int,k:int,acc:int) -> int =
  old!=-1 ? old :
  let ti=b0+idx,op=rs_tok(g,ti,0),sl=rs_tok(g,ti,1) in
  op==32 && sl!=q && sl!=k && sl!=acc ? sl : -1;
fn rl_ring_ok(old:int,idx:int,g:ints,b0:int) -> int =
  old==0 ? 0 :
  let op=rs_tok(g,b0+idx,0) in
  op==32 || op==66 || op==124 || op==125 || op==126 || op==127 || op==128 || op==129 || op==135 || op==136 || op==137 ? 1 : 0;
fn rl_ring_mask(g:ints,b0:int,blen:int) -> int =
  blen<3 ? 0 :
  let m=rs_tok(g,b0+blen-2,1) in
  (rs_tok(g,b0+blen-1,0)==135 || rs_tok(g,b0+blen-1,0)==127) && rs_tok(g,b0+blen-2,0)==66 &&
  rs_tok(g,b0+blen-2,2)==0 && m>0 && (m & (m+1))==0 &&
  iterate(rl_ring_ok,blen-2,1,g,b0)==1 ? m : 0;
fn rl_find_imm64(old:int,idx:int,g:ints,b0:int) -> int =
  old==-2 ? -2 :
  let ti=b0+idx,lo=rs_tok(g,ti,1),hi=rs_tok(g,ti,2) in
  rs_tok(g,ti,0)!=66 || (hi==0 && lo>=0) || (hi==-1 && lo<0) ? old :
  old==-1 ? ti :
  rs_tok(g,old,1)==lo && rs_tok(g,old,2)==hi ? old : -2;

fn rl_find_tail(old:int,idx:int,g:ints,i:int,count:int) -> int =
  old>=0 ? old :
  let j=i+4+idx in
  j+6>count ? -1 :
  rs_tok(g,j,0)==33 && rs_tok(g,j+1,0)==32 && rs_tok(g,j+2,0)==66 && rs_tok(g,j+2,1)==1 && rs_tok(g,j+2,2)==0 &&
  rs_tok(g,j+3,0)==124 && rs_tok(g,j+4,0)==33 && rs_tok(g,j+5,0)==12 && rs_tok(g,j+5,3)==i &&
  rs_tok(g,j+1,1)==rs_tok(g,j+4,1) && rs_tok(g,j+1,1)==rs_tok(g,i,1) ? j : -1;

fn rl_copy_byte(s:ints,idx:int,dst:int) -> ints ensures ints_len(result)==ints_len(s) =
  ints_set(s,262144+dst+idx,rs_get(s,1835008+idx));

fn rl_prologue(s:ints,g:ints,b0:int,blen:int,q:int,k:int,acc:int,cap0:int,rm:int) -> ints ensures ints_len(result)==ints_len(s) =
  let ih=rm>0 ? -1 : iterate(rl_find_imm64,blen,-1,g,b0),
      hv=ih>=0 ? 1 : 0,hlo=ih>=0 ? rs_tok(g,ih,1) : 0,hhi=ih>=0 ? rs_tok(g,ih,2) : 0,
      s0=rs_s4(rs_s4(rs_s4(s,1836000,0,1,q,k),1836004,acc,cap0,0,hv),1836008,hlo,hhi,rm,0),
      s1=rl_load_slot(rl_load_slot(rl_load_slot(rl_load_slot(s0,0,q),1,k),2,acc),3,cap0),
      s2=iterate(rl_xor_mark,blen,ints_set(iterate(rl_xor_clr,blen,s1),1836013,0),g,b0,blen) in
  hv==1 ? rl_mov_rcx_imm(s2,hlo,hhi) : s2;

fn rl_wjmp32(s:ints,pos:int,tgt:int) -> ints ensures ints_len(result)==ints_len(s) =
  rs_put_i32(ints_set(s,262144+pos,233),262144+pos+1,tgt-(pos+5));

fn rl_try_cave(s:ints,g:ints,i:int,blen:int,q:int,k:int,acc:int,cap0:int,p_hdr:int,p_done:int,rm:int) -> ints
 ensures ints_len(result)==ints_len(s) =
  let cp=rs_get(s,1836011),ce=rs_get(s,1836012),elen=rm>0 ? blen-2 : blen in
  p_done-p_hdr<5 || cp<=0 || cp+64>ce ? s :
  let s1=rl_prologue(s,g,i+4,elen,q,k,acc,cap0,rm),
      // entry guard: cmp r8,r9; jge ldone (0f 8d rel32)
      s2=rl_o2(rl_o4(rl_o3(s1,77,57,200),15,141,0,0),0,0),
      jg_pos=rs_get(s2,1836000)-4,
      // lea rdx,[r9-1] (49 8d 51 ff); cmp r8,rdx; jge ltail (7d 00)
      s3=rl_o2(rl_o3(rl_o4(s2,73,141,81,255),72,57,208),125,0),
      jt_pos=rs_get(s3,1836000)-1,
      lpair=rs_get(s3,1836000),
      // iter 0
      s4=iterate(rl_step,elen,s3,g,i+4),
      ok0=rs_get(s4,1836001)==1 && rs_get(s4,1836006)==1 && rs_get(s4,1836020)==3 ? 1 : 0,
      s5=rl_o3(rl_o3(ints_set(s4,1836006,0),73,137,194),73,255,192),
      // iter 1
      s6=iterate(rl_step,elen,s5,g,i+4),
      ok1=rs_get(s6,1836001)==1 && rs_get(s6,1836006)==1 && rs_get(s6,1836020)==3 ? 1 : 0,
      s7=rl_o3(rl_o3(rl_o3(ints_set(s6,1836006,0),73,137,194),73,255,192),72,57,208),
      rb=lpair-(rs_get(s7,1836000)+2) in
  ok0==0 || ok1==0 || rb<(-128) || rb>127 ? s :
  let s8=rl_o2(s7,124,rb & 255),
      ltail=rs_get(s8,1836000),
      rt=ltail-(jt_pos+1) in
  rt<0 || rt>127 ? s :
  let s9=rl_o2(rl_o3(rl_wb(s8,jt_pos,rt),77,57,200),125,0),
      jte_pos=rs_get(s9,1836000)-1,
      s10=iterate(rl_step,elen,s9,g,i+4),
      s11=rl_o3(rl_o3(s10,73,137,194),73,255,192),
      lmsk=rs_get(s11,1836000),
      rte=lmsk-(jte_pos+1),
      s12=rm>0 ? rl_oi32(rl_o3(rl_wb(s11,jte_pos,rte),65,129,226),rm) : rl_wb(s11,jte_pos,rte),
      ldone=rs_get(s12,1836000),
      s13=rl_store_slot(rl_store_slot(rl_w32(s12,jg_pos,ldone-(jg_pos+4)),0,q),2,acc),
      tot=rs_get(s13,1836000) in
  rte<0 || rte>127 || cp+tot+5>ce ? s :
  let s14=rl_wjmp32(iterate(rl_copy_byte,tot,s13,cp),cp+tot,p_done),
      s15=rl_wjmp32(s14,p_hdr,cp) in
  ints_set(s15,1836011,cp+tot+5);

fn rl_try_emit(s:ints,g:ints,i:int,j:int,q:int,k:int,acc:int,cap0:int,p_hdr:int,p_done:int) -> ints
 ensures ints_len(result)==ints_len(s) =
  let span=p_done-p_hdr,blen=j-(i+4) in
  span<24 || blen<1 || blen>64 || acc==q || acc==k ? s :
  let rm=rl_ring_mask(g,i+4,blen),elen=rm>0 ? blen-2 : blen,
      s_cave=(blen<=16 ? rl_try_cave(s,g,i,blen,q,k,acc,cap0,p_hdr,p_done,rm) : s) in
  rs_get(s_cave,1836011)!=rs_get(s,1836011) ? s_cave :
  let s1=rl_prologue(s,g,i+4,elen,q,k,acc,cap0,rm),
      lentry=rs_get(s1,1836000),
      // entry guard: cmp r8,r9 (4d 39 c8); jge ldone (7d 00)
      s2=rl_o2(rl_o3(s1,77,57,200),125,0),
      jge_pos=lentry+4,
      lhot=lentry+5,
      // emit pure register body (elen excludes hoisted & mask)
      s3=iterate(rl_step,elen,s2,g,i+4),
      sp_end=rs_get(s3,1836006),
      ok=rs_get(s3,1836001)==1 && sp_end==1 && rs_get(s3,1836020)==3 ? 1 : 0 in
  ok==0 ? s :
  // bottom-tested latch: mov r10,rax; inc r8; cmp r8,r9; jl lhot (7c rel8)
  let s4=rl_o3(rl_o3(rl_o3(s3,73,137,194),73,255,192),77,57,200),
      rel_back=lhot-(rs_get(s4,1836000)+2) in
  rel_back<(-128) || rel_back>127 ? rl_try_cave(s,g,i,blen,q,k,acc,cap0,p_hdr,p_done,rm) :
  let s5a=rl_o2(s4,124,rel_back & 255),
      // hoisted epilogue mask: and r10d, rm (41 81 e2 imm32) when rm>0
      s5=rm>0 ? rl_oi32(rl_o3(s5a,65,129,226),rm) : s5a,
      rel_exit=rs_get(s5,1836000)-(lentry+5) in
  rel_exit<0 || rel_exit>127 ? s :
  let s6=rl_wb(s5,jge_pos,rel_exit),
      s7=rl_store_slot(rl_store_slot(s6,0,q),2,acc),
      rem=span-rs_get(s7,1836000) in
  rem<0 ? rl_try_cave(s,g,i,blen,q,k,acc,cap0,p_hdr,p_done,rm) :
  let s8=rem==0 ? s7 : (rem>=2 && rem<=129 ? rl_o2(s7,235,rem-2) : s7),
      ftot=rs_get(s8,1836000) in
  ftot>span || (rem!=0 && (rem<2 || rem>129)) ? s :
  iterate(rl_copy_byte,ftot,s8,p_hdr);

fn rl_chk_jmp(old:int,t:int,g:ints,lo:int,hi:int) -> int =
  old!=0 ? 1 :
  let op=rs_tok(g,t,0) in
  (op==4 || op==5 || op==12 || op==13) ?
    (let rf=rs_tok(g,t,3) in rf>lo && rf<hi ? 1 : 0) : 0;
fn rs_regloop_one(s:ints,i:int,g:ints,count:int) -> ints ensures ints_len(result)==ints_len(s) =
  i+10>count ? s :
  rs_tok(g,i,0)!=32 || rs_tok(g,i+1,0)!=32 || rs_tok(g,i+2,0)!=89 || rs_tok(g,i+3,0)!=13 ? s :
  let q=rs_tok(g,i,1),k=rs_tok(g,i+1,1),z=rs_tok(g,i+3,3) in
  iterate(rl_chk_jmp,count,0,g,i,z)!=0 ? s :
  q<0 || k<0 || q==k ? s :
  let j=iterate(rl_find_tail,64,-1,g,i,count) in
  j<0 || z!=j+6 ? s :
  let acc=rs_tok(g,j,1),cap0=iterate(rl_find_cap,j-(i+4),-1,g,i+4,q,k,acc),
      p_hdr=(rs_rw(s,i) & 2097151),p_done=(rs_rw(s,z) & 2097151) in
  rl_try_emit(s,g,i,j,q,k,acc,cap0,p_hdr,p_done);

fn rs_regloop_pass(s:ints,count:int,g:ints) -> ints ensures ints_len(result)==ints_len(s) =
  let ce=rs_get(s,12),rb=rs_get(s,11),
      s0=ints_set(ints_set(s,1836011,ce+560),1836012,rb) in
  iterate(rs_regloop_one,count,s0,g,count);

fn rs_after_span_go(s:ints,count:int,entry:int,g:ints,code_end:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rbase>1835008 ? rs_bad(s) :
    let y0=rs_get(s,13),y1=rs_get(s,14) in
    rs_publish(rs_regloop_pass(iterate(rs_write,count,rs_emit_stub_prolog((iterate(rs_emit_tramp,15,iterate(rs_emit_tramp,15,rs_emit_stub_load_trap(rs_emit_stub_load_trap(rs_put_i32(iterate(rs_emit_pin_ls,4,rs_b2(rs_put_i32(iterate(rs_emit_pin_ls,4,(rs_b2(s,11,rbase,code_end)),code_end,0),262144+code_end+16,609520968),262144+code_end+20,8,195),code_end+22,1),262144+code_end+38,-1009613496),code_end+42,(y0>=0?(rs_rw(s,y0) & 2097151):-1)),code_end+70,(y1>=0?(rs_rw(s,y1) & 2097151):-1)),code_end+98,code_end+42),code_end+293,code_end+70)),code_end+488),g),count,g),entry,g);

fn rs_after_span(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let code_end=rs_get(s,1) in
    rs_after_span_go(s,count,entry,g,code_end,(let __ia1021_0=code_end+1072 in let __lv1021_0=(__ia1021_0 & 15) in __lv1021_0==0 ? __ia1021_0 : __ia1021_0+(16-__lv1021_0)));
fn rs_mark_sh(s:ints,i:int,raw:int,jt:int,p:int,end_off:int,ok:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let j0=jt-p-end_off in ok==1 && j0>=-128 && j0<=127 ? rs_set2(s,16+i,raw+67108864,15,1) : s;

fn rs_mark_short(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=rs_tok(g,i,0) in
    (op>13 && op!=303) || (op!=4 && op!=5 && op!=12 && op!=13 && op!=303) ? s :
    let raw=rs_rw(s,i),p=(raw & 2097151),count=rs_get(g,1) in
    raw>=67108864 ? s :
    op==303 ? (let y=rs_tok(g,i,2),x=rs_tok(g,i,1) in y<0 || y>=count || y==rs_get(s,13) || y==rs_get(s,14) ? s : rs_mark_sh(s,i,raw,(rs_rw(s,y) & 2097151),p,x<=15?25:28,1)) :
    let p814=(op==4 || op==13) ? rs_p814(s,g,i,op) : 0,i32e=op==13 ? rs_is_i32e(s,g,i,op) : 0,ref=rs_tok(g,i,3) in
    ref<0 || ref>=count || (op==13 && p814==0 && i32e==0) || (op==5 && (((raw >> 25) & 1)==1 || rs_is_and5(g,i,op,ref,count)==1)) ? s :
    rs_mark_sh(s,i,raw,(rs_rw(s,rs_tref(g,i,op,ref,count)) & 2097151),p,op==4||op==13?(p814==1?6:i32e==1?13:9):5,op==5||op==12||p814==1||i32e==1||((raw >> 21) & 1)==0?1:0);
fn rs_reoff(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let raw=rs_rw(s,i),d=rs_get(s,1) in
    raw<67108864 || raw>=134217728 ? (d==0 ? s : ints_set(s,16+i,raw-d)) :
      (let op=rs_tok(g,i,0) in
       op==5 || op==12 ? rs_set2(s,16+i,(raw-d)+67108864,1,d+3) :
       op==4 || op==13 || op==303 ? rs_set2(s,16+i,(raw-d)+67108864,1,d+4) :
       (d==0 ? s : ints_set(s,16+i,raw-d)));
fn rs_reoff_fix(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let oe=rs_get(s,15),dd=rs_get(s,1) in ints_set(s,1,oe-dd);
fn rs_mark_short_wl(s:ints,k:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_mark_short(s,rs_get(s,1250000+k),g);
fn rs_sh_pass(s:ints,count:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 || rs_get(s,15)==0 ? s :
    let bc=rs_get(s,1249999),
        s_m=(bc<=65536 ? iterate(rs_mark_short_wl,bc,ints_set(s,15,0),g) : iterate(rs_mark_short,count,ints_set(s,15,0),g)) in
    rs_get(s_m,15)==0 ? s_m :
    rs_reoff_fix(iterate(rs_reoff,count,rs_set2(s_m,15,rs_get(s_m,1),1,0),g));
fn rs_run_passes(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s0=iterate(rs_span,count,ints_set(rs_trap_best(iterate(rs_mark_tgt,count,rs_s4(ints_set(rs_b2(s,0,1,0),3,0),12,0,-1,-1,0),g),count),15,0),g)
    in rs_after_span(rs_sh_pass(rs_sh_pass(rs_sh_pass(ints_set(s0,15,1),count,g),count,g),count,g),count,entry,g);

fn gs_lower_record_ops_native(s:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=rs_get(g,1),entry=rs_get(g,2),n0=rs_get(g,3),n=n0&4095,eff=n0>>12
    in ints_len(s)!=2097152 || ints_len(g)>1048576 || rs_get(g,0)!=91001 || count<1 || count>200000 ||
    entry<0 || entry>=count || n<1 || n>1024 || eff<0 || eff>16383 || (4+5*count)+1232>ints_len(g) ? s :
    ints_set(rs_run_passes(s,count,entry,g),4,eff);

