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
  rs_hop(g,rs_hop(g,rs_hop(g,rs_hop(g,r,c),c),c),c);
fn rs_tref(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && i>=2 && rs_get(g,b-10)==4 && rs_get(g,b-5)==65 && rs_get(g,b-4)==1 &&
  ref>=0 && ref+1<count && rs_tok(g,ref,0)==4 ? ref+1 :
  op>=4&&op<=5 ? rs_hop4(g,rs_hop4(g,ref,count),count) : ref;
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
    ints_set(rs_set2(s,16+i,h+(sk_out==1?2097152:0)+(f_drop==1?4194304:0)+(f_rcx==1?8388608:0)+(fl16==1?16777216:0)+(f_66_as==1?33554432:0)+fcode*67108864,1,h+ne),15,s15);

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
    in rs_span_end_wr(s,i,h,d1==1 ? 0 : rs_ne_val(g,i,op,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,f_prev,praw,rs_p814(s,g,i,op),mode,sum124)-2*pl12,sk_out,f_drop,f_rcx,(f_81_4==1||d1==1)?1:0,f_66_as,fcode,fld==1?sum124:(op==66 && f_66_as==1?rs_get(s,15):0));
fn rs_span_end_b(s:ints,g:ints,i:int,op:int,h:int,count:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,praw:int,f_prev:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let l12=rs_is_l12(s,g,i,op),
        i32e=rs_is_i32e(s,g,i,op),
        p124=p_66_as==1 && l12==0,
        o124=op==124 && p124,
        acc=o124 ? rs_get(s,15) : 0,
        sum124=acc+(p124 ? rs_tok(g,i-1,1) : 0),
        fold124=o124 ? (rs_is_66_as_pair(s,g,i,count)==1 && rs_tok(g,i+2,0)==124 && sum124+rs_tok(g,i+1,1)<=127 ? 1 : 0) : 0,
        sk_out=i32e==1 ? 0 : fold124==1 ? (p_66_as==1 ? ((praw >> 21) & 1) : 0) : (op==66 && f_66_as==1 && i>0 && rs_tok(g,i-1,0)==124 && ((praw >> 21) & 1)==1 && praw>=67108864 && (praw >> 26)==1 ? 1 : f_prev),
        fcode=fold124==1 ? 1 : (acc>0 ? sum124+1 : 0),
        jtdead=let b=4+5*i in (op==65 && i>=1 && rs_get(g,b-5)==4 && rs_get(g,b+1)==1 && i+1<count && rs_tref(g,i+1,rs_get(g,b+5),rs_get(g,b+8),count)!=rs_get(g,b+8)) || (op==5 && rs_is_and5(g,i,op,rs_tok(g,i,3),count)==1) || (op==65 && rs_get(g,b+1)==0 && i>=1 && i+1<count && rs_get(g,b-5)==5 && rs_get(g,b-2)==i+1 && rs_get(g,b+5)==4) ? 1 : 0
    in rs_span_end_ne_go(s,g,i,op,h,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,sk_out,fcode,fold124+2*l12+4*i32e,sum124,jtdead+2*f_prev);

fn rs_span_go2(s:ints,i:int,g:ints,op:int,h:int,count:int,ne0:int,f_66_as:int,can_nxt:int,nop:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f_rcx=f_66_as==0 && op==66 && (nop==54 || (nop>=70 && nop<=90 && nop!=80) || (nop>=106 && nop<=108) || (nop>=113 && nop<=114) || (nop>=124 && nop<=132)) ? 1 : 0,
        f_81_4=op>=81 && op<=89 && ((nop==4 || nop==13) || (i+3<count && rs_tg(s,i+3)==0 && rs_is_and5(g,i+1,nop,rs_tok(g,i+1,3),count)==1)) ? 1 : 0,
        f_drop=f_66_as==0 && f_81_4==0 && f_rcx==0 && can_nxt==1 && rs_is_pin_op(op,x)!=1 && (op==27 || op==29 || op==34 || op==40 || op==66 || op==69 || (op>=70 && op<=90 && op!=80) || (op>=106 && op<=108) || op>=113 && op<=114 || (op>=124 && op<=132) || op==167 || op>=172 && op<=173 || op==303) && ((rs_is_pin_op(nop,rs_tok(g,i+1,1))!=1 && (nop==4 || nop==13 || nop==26 || nop==34 || nop==40 || nop==69 || nop==80 || nop==167 || nop>=172 && nop<=173 || nop==305) && (nop!=26 || i+2<count)) || (op!=124 && op!=125 && (nop==124 || rs_is_66_as_pair(s,g,i,count)==1))) ? 1 : 0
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
  = let nt=(op<22 || op>29 || op==26) ? 1 : 0,
        f302=op==302 || op==307 ? 1 : 0,
        el=(op==28 ? 95 : op==24 ? 47 : op==25 ? 3 : op==23 ? 6 : op==22 ? 1 : op==29 ? 38 : op==27 ? 8 : op==65 ? 2 : op==66 ? (trap==0 ? (x==0 ? 3 : 6) : (trap==-1 && x<0 ? 8 : 11)) : op==307 ? n+5 : op==302 ? 10 : op==303 ? (x<=15 ? 26 : 29) : rs_is_pin_op(op,x)==1 ? (op>=32&&op<=33 ? (x==0 ? 1 : 2) : 4) : op>=32&&op<=33 && x>=4 && x<=15 ? 3 : n),
        ne0=op==303 && (trap==rs_get(s,13) || trap==rs_get(s,14)) ? (x>=1 && x<=15 ? 16 : 23) : el
    in op<0 || op>307 || h<0 || h+el>=1835008 ||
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
fn rs_span_3233_fast(s:ints,i:int,g:ints,op:int,h:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let el=(x<4 ? (x==0 ? 1 : 2) : x<=15 ? 3 : 6),
        praw=(i>0 ? rs_rw(s,i-1) : 0),
        f_prev=((praw & 16777215)>=4194304 ? 1 : 0),
        f_66_as=(op==32 && i>0 && ((praw >> 25) & 1)==1 && (rs_tok(g,i-1,0)==126 || rs_tok(g,i-1,0)==83) ? 1 : 0),
        ne=(f_66_as==1 ? 0 : el-f_prev) in
    ne<0 || h+el>=1835008 ? rs_bad(s) :
    ints_set(rs_set2(s,16+i,h+(f_prev==1?2097152:0)+(f_66_as==1?33554432:0),1,h+ne),15,0);
fn rs_is_drop_nop(i:int,g:ints,count:int,nop:int) -> int =
  (nop==4 || nop==13 || nop==26 || nop==34 || nop==40 || nop==69 || nop==80 || nop==167 || nop==172 || nop==173 || nop==305) &&
  rs_is_pin_op(nop,rs_tok(g,i+1,1))!=1 && (nop!=26 || i+2<count) ? 1 : 0;
fn rs_span_125_fast(s:ints,i:int,g:ints,h:int,count:int,praw:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f_prev=((praw & 16777215)>=4194304 ? 1 : 0),
        can_nxt=(i+1<count && rs_tg(s,i+1)==0 ? 1 : 0),
        nop=(can_nxt==1 ? rs_tok(g,i+1,0) : -1),
        f_drop=(can_nxt==1 ? rs_is_drop_nop(i,g,count,nop) : 0),
        ne=(f_drop==0 && f_prev==0 ? 5 : (6-f_drop)-f_prev) in
    ne<0 ? rs_bad(s) :
    ints_set(rs_set2(s,16+i,h+(f_prev==1?2097152:0)+(f_drop==1?4194304:0),1,h+ne),15,0);
fn rs_span_66_fast(s:ints,i:int,g:ints,h:int,count:int,x:int,praw:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f_prev=((praw & 16777215)>=4194304 ? 1 : 0),
        can_nxt=(i+1<count && rs_tg(s,i+1)==0 ? 1 : 0),
        nop=(can_nxt==1 ? rs_tok(g,i+1,0) : -1),
        f_66_as=(nop==124 || nop==125 || (nop==126 && x==4) ? 1 : 0),
        f_rcx=(f_66_as==0 && (nop==54 || (nop>=70 && nop<=90 && nop!=80) || (nop>=106 && nop<=108) || (nop>=113 && nop<=114) || (nop>=124 && nop<=132)) ? 1 : 0),
        f_drop=(f_66_as==0 && f_rcx==0 && can_nxt==1 && (rs_is_drop_nop(i,g,count,nop)==1 || nop==124 || rs_is_66_as_pair(s,g,i,count)==1) ? 1 : 0),
        sk_out=(f_66_as==1 && i>0 && rs_tok(g,i-1,0)==124 && ((praw >> 21) & 1)==1 && praw>=67108864 && (praw >> 26)==1 ? 1 : f_prev),
        ne=(f_66_as==1 ? 0 : (x==0 ? 2 : f_rcx==1 ? 3 : f_drop==1 ? 5 : 2)-f_prev) in
    ne<0 ? rs_bad(s) :
    ints_set(rs_set2(s,16+i,h+(sk_out==1?2097152:0)+(f_drop==1?4194304:0)+(f_rcx==1?8388608:0)+(f_66_as==1?33554432:0),1,h+ne),15,f_66_as==1?rs_get(s,15):0);
fn rs_span(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let count=rs_get(g,1),ib=4+5*i,op=rs_get(g,ib),x=rs_get(g,ib+1),h=rs_get(s,1) in
    (op==32 || op==33) && h>=0 && x>=0 && x<=1024 ? rs_span_3233_fast(s,i,g,op,h,x) :
    op==66 && h>=0 && h+6<1835008 && x>=0 && x<=127 && rs_get(g,ib+2)==0 ?
      (let praw=(i>0 ? rs_rw(s,i-1) : 0) in
       ((praw >> 25) & 1)==0 ? rs_span_66_fast(s,i,g,h,count,x,praw) :
       rs_span_chk(s,i,g,op,rs_get(g,(4+5*count)+4*op),rs_get(g,(4+5*count)+4*op+1),rs_get(g,(4+5*count)+4*op+2),rs_get(g,(4+5*count)+4*op+3),h,count,rs_get(g,ib+3),0,x)) :
    op==125 && h>=0 && h+6<1835008 ?
      (let praw=(i>0 ? rs_rw(s,i-1) : 0) in
       ((praw >> 25) & 1)==0 ? rs_span_125_fast(s,i,g,h,count,praw) :
       rs_span_chk(s,i,g,op,rs_get(g,(4+5*count)+4*op),rs_get(g,(4+5*count)+4*op+1),rs_get(g,(4+5*count)+4*op+2),rs_get(g,(4+5*count)+4*op+3),h,count,rs_get(g,ib+3),rs_get(g,ib+2),x)) :
    let tb=(4+5*count)+4*op in
    rs_span_chk(s,i,g,op,rs_get(g,tb),rs_get(g,tb+1),rs_get(g,tb+2),rs_get(g,tb+3),h,count,rs_get(g,ib+3),rs_get(g,ib+2),x);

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
fn rs_trap_cnt(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=rs_tok(g,i,0) in
    op!=303 ? s :
    let y=rs_tok(g,i,2) in
    y>=0 && y<rs_get(g,1) ? ints_set(s,1048576+y,rs_get(s,1048576+y)+1) : s;
fn rs_trap_best0(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=rs_get(s,1048576+i) in
    c==0 ? s :
    c>rs_get(s,15) ? rs_s4(s,12,rs_get(s,15)>rs_get(s,12)?rs_get(s,15):rs_get(s,12),i,rs_get(s,15)>rs_get(s,12)?rs_get(s,13):rs_get(s,14),c) :
    c>rs_get(s,12) ? rs_set2(s,12,c,14,i) : s;
fn rs_trap_best_wl_one(s:ints,y:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c0=rs_get(s,15),y0=rs_get(s,13),c1=rs_get(s,12),y1=rs_get(s,14) in
    c>c0 || (c==c0 && y<y0) ? rs_s4(s,12,c0>c1 || (c0==c1 && y0<y1)?c0:c1,y,c0>c1 || (c0==c1 && y0<y1)?y0:y1,c) :
    c>c1 || (c==c1 && y<y1) ? rs_set2(s,12,c,14,y) : s;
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


fn rs_write_op_hi_go(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,o:int,j:int,jb:int,f66as:int,sh:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let p814=(op==4 || op==13) ? rs_p814(s,g,i,op) : 0,pop=p814==1 ? rs_tok(g,rs_pi(g,i,op),0) : 0,jcc=p814==1 ? (op==13 ? rs_jcc_dir(pop) : rs_jcc_inv(pop)) : 5 in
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
    op==23 ? rs_b2(rs_put_i32(s,262144+p,-768518055),262144+p+4,201,195) :
    op==22 ? ints_set(s,262144+p,81) :
    op==27 ? rs_emit_rodata_lea(s,p,x,rs_get(s,11)) :
    rs_is_pin_op(op,x)==1 ? (op>=32&&op<=33 ? (x==0 ? ints_set(s,262144+p,op==32?83:91) : rs_b2(s,262144+p,65,(op==32?83:91)+x)) : rs_put_i32(s,262144+p,(x==0?72:76)+35584+(28+8*x)*65536+603979776)) :
    op==307 ? rs_b1w(iterate(rs_fill,n,s,g,rs_get(s,4),262144+p),262144+p+n,232,rs_get(s,12)+22-(p+n+5)) :
    op==302 ? rs_b1w(rs_b1w(s,262144+p,184,b*256+rs_get(s,8)),262144+p+5,232,rs_get(s,12)+488-(p+10)) :
    (op==65 ? (((raw >> 24) & 1)==1 ? s : rs_b2(s,262144+p,106,a)) :
    op==66 ? (f66as==1 ? s : rs_emit_66_go(s,262144+p,a,b,dr,dr==2?1:0)) :
    op==167 && sk==1 && i>0 && rs_is_l12(s,g,i-1,rs_tok(g,i-1,0))==1 ? (dr==1 ? s : ints_set(s,262144+p,80)) :
    sk==1 && (op!=124 || (i>0 && ((rs_rw(s,i-1) >> 22) & 3)==2)) ? iterate(rs_fill,n-1,s,g,rs_get(s,4),262144+p) :
    op>=32&&op<=33 ? (a>=-128 && a<=127 ? ints_set(rs_b2(s,262144+p,op==33?143:255,op==33?69:117),262144+p+2,a<0?256+a:a) : rs_put_i32(rs_b2(s,262144+p,op==33?143:255,(op==33?69:117)+64),262144+p+2,a)) :
    op==40 || op==54 ? rs_emit_4054(s,p,a,t,op==54?1:0) :
    (let __lv1029_0=262144+p,__lv1029_1=op==4 || op==5 || op==12 || op==13,__lv1029_2=__lv1029_1 ? rs_get(s,9) : 0,__lv1029_3=__lv1029_1 && raw>=67108864 ? 1 : 0,__lv1029_4=__lv1029_2<0 ? 256+__lv1029_2 : __lv1029_2 in
    rs_write_op_hi_go(s,i,g,op,raw,n,sk,dr,p,__lv1029_0,__lv1029_2,__lv1029_4,f66as,__lv1029_3)));

fn rs_write_op(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_write_op_go(s,i,g,op,raw,n,sk,dr,rs_get(s,5),rs_get(s,6),rs_get(s,7),rs_get(s,8),rs_get(s,10),op==66||op==83||op==126||op==167||op==5||op==12?((raw >> 25) & 1):0);
fn rs_write_go(s:ints,i:int,g:ints,op:int,x:int,y:int,ref:int,raw:int,p:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let cnt=rs_get(g,1),base=4+5*cnt,tb=base+4*op,t2=rs_get(g,tb+2),t3=rs_get(g,tb+3),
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
        t=(t3>=0 || op==303 || op==40 || op==54 ? (rs_rw(s,y) & 2097151) : 0)-p-(op==303?(x<=15?21:24)+(f124?0:4):t3-sk+4)
    in rs_write_op(rs_s3(rs_s4(s,4,at,p,a,b),8,x,j,t),i,g,op,raw,n,sk,dr);
fn rs_write_3233_fast(s:ints,op:int,x:int,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = x<4 ? (x==0 ? ints_set(s,262144+p,op==32?83:91) : rs_b2(s,262144+p,65,(op==32?83:91)+x)) :
    (let a=-8*(x+1) in a>=-128 ? ints_set(rs_b2(s,262144+p,op==33?143:255,op==33?69:117),262144+p+2,256+a) :
    rs_put_i32(rs_b2(s,262144+p,op==33?143:255,(op==33?69:117)+64),262144+p+2,a));
fn rs_write_66_fast(s:ints,a:int,dr:int,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in rs_dr_set(rs_b2(s,o,106,a),o,dr,2,2,89);
fn rs_write_125_fast(s:ints,dr:int,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = dr==0 ? rs_w1b(s,262144+p,204032089,36) :
    ints_set(rs_w1b(s,262144+p,692607065,200),262144+p+5,80);
fn rs_write(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let raw=rs_rw(s,i),ib=4+5*i,op=rs_get(g,ib),p=(raw & 2097151),sk=((raw >> 21) & 1),dr=((raw >> 22) & 3) in
    op==66 ? (((raw >> 25) & 1)==1 ? s :
      sk==0 && rs_get(g,ib+2)==0 && rs_get(g,ib+1)>=0 && rs_get(g,ib+1)<=127 && (dr==0 || (dr==2 && rs_get(g,ib+1)>=1)) ? rs_write_66_fast(s,rs_get(g,ib+1),dr,p) :
      rs_write_go(s,i,g,op,rs_get(g,ib+1),rs_get(g,ib+2),rs_get(g,ib+3),raw,p,sk,dr)) :
    (op==32 || op==33) && sk==0 ? rs_write_3233_fast(s,op,rs_get(g,ib+1),p) :
    op==125 && sk==0 && (i==0 || ((rs_rw(s,i-1) >> 25) & 1)==0) ? rs_write_125_fast(s,dr,p) :
    rs_write_go(s,i,g,op,rs_get(g,ib+1),rs_get(g,ib+2),rs_get(g,ib+3),raw,p,sk,dr);

fn rs_publish_go(s:ints,entry:int,g:ints,pfrom:int,plen:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 || rs_get(s,1)<1 ? s :
    rs_s3((plen>0 ? iterate(rs_copy_pool,plen,s,g,pfrom,rbase) : s),1,rbase+(plen>0?plen:0),(rs_rw(s,entry) & 2097151),1);

fn rs_publish(s:ints,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pfrom=(4+5*rs_get(g,1))+2076 in
    rs_publish_go(s,entry,g,pfrom,ints_len(g)-pfrom,rs_get(s,11));

fn rs_emit_stub_prolog(s:ints,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    rs_b1w(rs_s3(rs_w4(rs_w4(rs_w4(rs_w4(s,o,1213553217,-1047927415,1141434817,1288222223),o+16,13436045,1275068416,-1070480343,1239451977),o+32,-2092367735,-906032960,-1991969419,-393655863),o+48,-1958163969,-2092316156,-1991702296,1976141056),o+64,239,65,82),o+67,233,-538);

fn rs_after_span_go(s:ints,count:int,entry:int,g:ints,code_end:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rbase>1835008 ? rs_bad(s) :
    let y0=rs_get(s,13),y1=rs_get(s,14) in
    rs_publish(iterate(rs_write,count,rs_emit_stub_prolog((iterate(rs_emit_tramp,15,iterate(rs_emit_tramp,15,rs_emit_stub_load_trap(rs_emit_stub_load_trap(rs_put_i32(iterate(rs_emit_pin_ls,4,rs_b2(rs_put_i32(iterate(rs_emit_pin_ls,4,(rs_b2(s,11,rbase,code_end)),code_end,0),262144+code_end+16,609520968),262144+code_end+20,8,195),code_end+22,1),262144+code_end+38,-1009613496),code_end+42,(y0>=0?(rs_rw(s,y0) & 2097151):-1)),code_end+70,(y1>=0?(rs_rw(s,y1) & 2097151):-1)),code_end+98,code_end+42),code_end+293,code_end+70)),code_end+488),g),entry,g);

fn rs_after_span(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let code_end=rs_get(s,1) in
    rs_after_span_go(s,count,entry,g,code_end,(let __ia1021_0=code_end+560 in let __lv1021_0=(__ia1021_0 & 15) in __lv1021_0==0 ? __ia1021_0 : __ia1021_0+(16-__lv1021_0)));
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
  = let count=rs_get(g,1),entry=rs_get(g,2),n=rs_get(g,3)
    in ints_len(s)!=2097152 || ints_len(g)>1048576 || rs_get(g,0)!=91001 || count<1 || count>200000 ||
    entry<0 || entry>=count || n<1 || n>1024 || (4+5*count)+1232>ints_len(g) ? s :
    rs_run_passes(s,count,entry,g);

