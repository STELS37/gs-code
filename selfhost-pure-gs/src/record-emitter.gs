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
fn rs_clip(x:int,a:int,b:int) -> int = x<a || x>b ? 0 : x;
fn rs_tok(g:ints,i:int,k:int) -> int = rs_get(g,4+5*i+k);
fn rs_base(g:ints) -> int = 4+5*rs_get(g,1);
fn rs_tbl(g:ints,op:int,k:int) -> int = rs_get(g,rs_base(g)+4*op+k);
fn rs_is_pin_op(op:int,x:int) -> int = (op==32 || op==33 || op==34) && x>=0 && x<4 ? 1 : 0;
fn rs_pin_len(op:int,x:int) -> int =
  op==32 || op==33 ? (x==0 ? 1 : 2) : 4;
fn rs_len_66(a:int,b:int) -> int =
  b==0 ? (a==0 ? 3 : 6) : (b==-1 && a<0 ? 8 : 11);
fn rs_q4(r:int,s:int) -> int =
  let a=r>=2048*s ? 8 : 0, r1=r-256*s*a,
      b=r1>=1024*s ? 4 : 0, r2=r1-256*s*b,
      c=r2>=512*s ? 2 : 0, r3=r2-256*s*c,
      d=r3>=256*s ? 1 : 0 in
  a+b+c+d;
fn rs_f124(v:int) -> int =
  let a=rs_q4(v,4194304) in a*16+rs_q4(v-1073741824*a,262144);
fn rs_no26(v:int) -> int = v-67108864*rs_f124(v);
fn rs_f26(v:int) -> int = rs_no26(v)>=33554432?1:0;
fn rs_tg(s:ints,i:int) -> int = rs_get(s,262144+i);
fn rs_no25(v:int) -> int = let w=rs_no26(v) in w>=33554432?w-33554432:w;
fn rs_f25(v:int) -> int = rs_no25(v)>=16777216?1:0;
fn rs_no24(v:int) -> int = let w=rs_no25(v) in w>=16777216?w-16777216:w;
fn rs_no23(v:int) -> int = let u=rs_no24(v),a=u>=8388608?u-8388608:u in a>=4194304?a-4194304:a;
fn rs_off(v:int) -> int = let b=rs_no23(v) in b>=2097152?b-2097152:b;
fn rs_is_skip(v:int) -> int = rs_no23(v)>=2097152?1:0;
fn rs_is_drop(v:int) -> int = let u=rs_no24(v) in u>=8388608?2:u>=4194304?1:0;
fn rs_starts_59(op:int) -> int =
  op==54 || (op>=70 && op<=90 && op!=80) ||
  (op>=106 && op<=108) || op==113 || op==114 ||
  (op>=124 && op<=132) ? 1 : 0;
fn rs_starts_58(op:int,x:int) -> int =
  rs_is_pin_op(op,x)==1 ? 0 :
  (op==4 || op==13 || op==26 || op==34 || op==40 || op==69 || op==80 ||
   op==167 || op==172 || op==173 || op==305 ? 1 : 0);
fn rs_ends_50(op:int,x:int) -> int =
  rs_is_pin_op(op,x)==1 ? 0 :
  (op==27 || op==29 || op==34 || op==40 || op==66 || op==69 ||
   (op>=70 && op<=90 && op!=80) || (op>=106 && op<=108) || op==113 || op==114 ||
   (op>=124 && op<=132) || op==167 || op==172 || op==173 || op==303 ? 1 : 0);
fn rs_is_and5(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && ref==i+2 && i+2<count && rs_get(g,b+5)==65 && rs_get(g,b+6)==0 && rs_get(g,b+10)==4 ? 1 : 0;
fn rs_is_and4(g:ints,i:int,op:int) -> int =
  let b=4+5*i in
  op==4 && i>=2 && rs_get(g,b-10)==5 && rs_get(g,b-7)==i && rs_get(g,b-5)==65 && rs_get(g,b-4)==0 ? 1 : 0;
fn rs_is_and_dead(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  rs_is_and5(g,i,op,ref,count)==1 || (op==65 && rs_get(g,b+1)==0 && i>=1 && i+1<count && rs_get(g,b-5)==5 && rs_get(g,b-2)==i+1 && rs_get(g,b+5)==4) ? 1 : 0;
fn rs_pi(g:ints,i:int,op:int) -> int =
  rs_is_and4(g,i,op)==1 ? i-3 : i-1;
fn rs_p814(s:ints,g:ints,i:int,op:int) -> int =
  op!=4 ? 0 : let pi=rs_pi(g,i,op) in pi>=0 ? rs_f25(rs_rw(s,pi)) : 0;
fn rs_hop(g:ints,r:int,c:int) -> int =
  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? rs_tok(g,r+1,3) : r;
fn rs_hop4(g:ints,r:int,c:int) -> int =
  rs_hop(g,rs_hop(g,rs_hop(g,rs_hop(g,r,c),c),c),c);
fn rs_tref(g:ints,i:int,op:int,ref:int,count:int) -> int =
  let b=4+5*i in
  op==5 && i>=2 && rs_get(g,b-10)==4 && rs_get(g,b-5)==65 && rs_get(g,b-4)==1 &&
  ref>=0 && ref+1<count && rs_tok(g,ref,0)==4 ? ref+1 :
  (op==4 || op==5) ? rs_hop4(g,rs_hop4(g,ref,count),count) : ref;
fn rs_is_jt65(g:ints,i:int,op:int,count:int) -> int =
  let b=4+5*i in
  op==65 && i>=1 && rs_get(g,b-5)==4 && rs_get(g,b+1)==1 && i+1<count &&
  rs_tref(g,i+1,rs_get(g,b+5),rs_get(g,b+8),count)!=rs_get(g,b+8) ? 1 : 0;
fn rs_set_if(s:ints,c:bool,idx:int,v:int) -> ints ensures ints_len(result)==ints_len(s) = c ? ints_set(s,idx,v) : s;
fn rs_mark_tgt(s:ints,i:int,g:ints) -> ints ensures ints_len(result)==ints_len(s) =
 let op=rs_tok(g,i,0),count=rs_get(g,1),ref=rs_tok(g,i,3),trap=rs_tok(g,i,2),tref=rs_tref(g,i,op,ref,count),ok=op>=0 && op<=307 && op!=29 && op!=27 && op!=28 in
 rs_set_if(rs_set_if(s,ok && rs_is_and5(g,i,op,ref,count)==0 && rs_tbl(g,op,2)>=0 && op!=300 && op!=301 && tref>=0 && tref<count,262144+tref,1),ok && (rs_tbl(g,op,3)>=0 || op==303) && trap>=0 && trap<count,262144+trap,1);
fn rs_eff_len(op:int,x:int,y:int,n:int) -> int =
  op==28 ? 95 : op==29 ? 38 : op==27 ? 8 :
  op==65 ? 2 : op==66 ? rs_len_66(x,y) :
  op==302 ? n+5 : op==307 ? n+5 : op==303 ? (x<=15 ? 26 : 29) :
  rs_is_pin_op(op,x)==1 ? rs_pin_len(op,x) :
  (op==32 || op==33) && x>=4 && x<=15 ? 3 : n;
fn rs_is_66_as_pair(s:ints,g:ints,i:int,count:int) -> int =
  i+2<count && rs_tg(s,i+1)==0 && rs_tg(s,i+2)==0 &&
  rs_tok(g,i+1,0)==66 && rs_tok(g,i+1,2)==0 &&
  rs_tok(g,i+1,1)>=0 && rs_tok(g,i+1,1)<=127 &&
  (rs_tok(g,i+2,0)==124 || rs_tok(g,i+2,0)==125) ? 1 : 0;
fn rs_can_fold124(s:ints,g:ints,i:int,count:int,sum:int) -> int =
  rs_is_66_as_pair(s,g,i,count)==1 && rs_tok(g,i+2,0)==124 && sum+rs_tok(g,i+1,1)<=127 ? 1 : 0;
fn rs_p66as(s:ints,i:int) -> int = i>0 ? rs_f26(rs_rw(s,i-1)) : 0;
fn rs_is_l12(s:ints,g:ints,i:int,op:int) -> int = op==124 && i>=3 && rs_tok(g,i-1,0)==32 && rs_p66as(s,i)==1 ? 1 : 0;
fn rs_prev_l12(s:ints,g:ints,i:int,op:int) -> int = op==167 && i>0 && rs_is_l12(s,g,i-1,rs_tok(g,i-1,0))==1 ? 1 : 0;
fn rs_is_i32e(s:ints,g:ints,i:int,op:int) -> int = op==13 && i>0 && rs_tok(g,i-1,0)==114 && rs_p66as(s,i)==1 ? 1 : 0;
fn rs_is_i32chk(s:ints,g:ints,i:int,count:int) -> int =
  let b=4+5*i in
  i+6<count && rs_get(g,b+1)==-2147483648 && rs_get(g,b+2)==-1 &&
  rs_get(g,b+5)==83 && rs_get(g,b+10)==32 &&
  rs_get(g,b+15)==66 && rs_get(g,b+16)==2147483647 &&
  rs_get(g,b+20)==85 && rs_get(g,b+25)==114 && rs_get(g,b+30)==13 &&
  rs_tg(s,i+1)+rs_tg(s,i+2)+rs_tg(s,i+3)+rs_tg(s,i+4)+rs_tg(s,i+5)+rs_tg(s,i+6)==0 ? 1 : 0;
fn rs_d4054(op:int,x:int,sk:int) -> int =
  (op==40 || op==54) && sk==0 ? (x==0 ? (op==54 ? 8 : 6) : x>=1 && x<=127 ? 2 : 0) : 0;
fn rs_span_end_wr(s:ints,i:int,h:int,ne:int,sk_out:int,f_drop:int,f_rcx:int,fl16:int,f_66_as:int,fcode:int,s15:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ne<0 ? rs_bad(s) :
    ints_set(rs_set2(s,16+i,h+(sk_out==1?2097152:0)+(f_drop==1?4194304:0)+(f_rcx==1?8388608:0)+(fl16==1?16777216:0)+(f_66_as==1?33554432:0)+fcode*67108864,1,h+ne),15,s15);

fn rs_ne_val(g:ints,i:int,op:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,f_prev:int,praw:int,p_81_4:int,mode:int,sum124:int) -> int
  = let x=rs_tok(g,i,1) in
    mode==1 ? 13 : mode==2 ? 6-f_drop : mode==3 ? 0 : f_66_as==1 ? (op==5 ? 2 : 0) : p_66_as==1 ? (op==126 ? 6-f_drop : (sum124==1 ? 4 : 5)) : op==124 && f_drop==0 ? (f_prev==1 && rs_is_drop(praw)!=2 ? 4 : 5) : op==125 && f_drop==0 && f_prev==0 ? 5 : (op==66 && rs_tok(g,i,2)==0 && x>=0 && x<=127 ? (f_rcx==1 ? (x>0 ? 3 : 2) : f_drop==1 ? (x>0 ? 5 : 2) : 2) : ne0-(f_rcx+f_drop))-f_prev-(7*f_81_4)-(3*p_81_4)-rs_d4054(op,x,f_prev);
fn rs_span_end_ne_go(s:ints,g:ints,i:int,op:int,h:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,sk_out:int,fcode:int,fold124:int,sum124:int,dead:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let praw=i>0 ? rs_rw(s,i-1) : 0,
        f_prev=i>0 && rs_no24(praw)>=4194304 ? 1 : 0,
        pl12=rs_prev_l12(s,g,i,op)==1 && f_prev==1 && f_66_as==0 ? 1 : 0,
        mode=rs_is_i32e(s,g,i,op)==1 ? 1 : rs_is_l12(s,g,i,op)==1 ? 2 : fold124==1 ? 3 : 0
    in rs_span_end_wr(s,i,h,dead==1 ? 0 : rs_ne_val(g,i,op,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,f_prev,praw,rs_p814(s,g,i,op),mode,sum124)-2*pl12,sk_out,f_drop,f_rcx,(f_81_4==1||dead==1)?1:0,f_66_as,fcode,fold124==1?sum124:(op==66 && f_66_as==1?rs_get(s,15):0));
fn rs_span_end_ne(s:ints,g:ints,i:int,op:int,h:int,count:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,sk_out:int,fcode:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let l12=rs_is_l12(s,g,i,op),
        sum124=(op==124 && p_66_as==1 && l12==0 ? rs_get(s,15) : 0)+(p_66_as==1 && l12==0 ? rs_tok(g,i-1,1) : 0),
        fold124=op==124 && p_66_as==1 && l12==0 ? rs_can_fold124(s,g,i,count,sum124) : 0
    in rs_span_end_ne_go(s,g,i,op,h,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,sk_out,fcode,fold124,sum124,rs_is_jt65(g,i,op,count)==1||rs_is_and_dead(g,i,op,rs_tok(g,i,3),count)==1 ? 1 : 0);

fn rs_span_end_b(s:ints,g:ints,i:int,op:int,h:int,count:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int,p_66_as:int,praw:int,f_prev:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let l12=rs_is_l12(s,g,i,op),
        acc=op==124 && p_66_as==1 && l12==0 ? rs_get(s,15) : 0,
        sum124=acc+(p_66_as==1 && l12==0 ? rs_tok(g,i-1,1) : 0),
        fold124=op==124 && p_66_as==1 && l12==0 ? rs_can_fold124(s,g,i,count,sum124) : 0
    in rs_span_end_ne(s,g,i,op,h,count,ne0,f_66_as,f_rcx,f_81_4,f_drop,p_66_as,rs_is_i32e(s,g,i,op)==1 ? 0 : fold124==1 ? (p_66_as==1 ? rs_is_skip(praw) : 0) : (op==66 && f_66_as==1 && i>0 && rs_tok(g,i-1,0)==124 && rs_is_skip(praw)==1 && rs_f124(praw)==1 ? 1 : f_prev),fold124==1 ? 1 : (acc>0 ? sum124+1 : 0));
fn rs_span_end(s:ints,g:ints,i:int,op:int,h:int,count:int,ne0:int,f_66_as:int,f_rcx:int,f_81_4:int,f_drop:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let praw=i>0 ? rs_rw(s,i-1) : 0 in
    rs_span_end_b(s,g,i,op,h,count,ne0,f_66_as,f_rcx,f_81_4,f_drop,(op==124 || op==125 || op==126) && rs_p66as(s,i)==1 ? 1 : 0,praw,i>0 && rs_no24(praw)>=4194304 ? 1 : 0);
fn rs_span_go2(s:ints,i:int,g:ints,op:int,h:int,count:int,ne0:int,f_66_as:int,can_nxt:int,nop:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f_rcx=f_66_as==0 && can_nxt==1 && op==66 && rs_starts_59(nop)==1 ? 1 : 0,
        f_81_4=rs_is_cmp8x(op)==1 && ((can_nxt==1 && nop==4) || (i+3<count && rs_tg(s,i+3)==0 && rs_is_and5(g,i+1,nop,rs_tok(g,i+1,3),count)==1)) ? 1 : 0,
        f_drop=f_66_as==0 && f_81_4==0 && f_rcx==0 && can_nxt==1 && rs_ends_50(op,x)==1 && ((rs_starts_58(nop,rs_tok(g,i+1,1))==1 && (nop!=26 || i+2<count)) || (op!=124 && op!=125 && (nop==124 || rs_is_66_as_pair(s,g,i,count)==1))) ? 1 : 0
    in rs_span_end(s,g,i,op,h,count,ne0,f_66_as,f_rcx,f_81_4,f_drop);

fn rs_f66as_calc(s:ints,i:int,g:ints,op:int,count:int,ref:int,trap:int,x:int,can_nxt:int,nop:int) -> int =
  let p66=rs_p66as(s,i),pop=p66==1 ? rs_tok(g,i-1,0) : -1 in
  (op==167 && can_nxt==1 && nop==54) || (op==66 && ((trap==0 && x>=0 && x<=127 && can_nxt==1 && (nop==124 || nop==125 || (nop==126 && x==4))) || rs_is_i32chk(s,g,i,count)==1)) || (op==5 && ref==i+2 && i+1<count && rs_tok(g,i+1,0)==65) || (p66==1 && ((op==126 && can_nxt==1 && i+2<count && rs_tg(s,i+2)==0 && nop==32 && rs_tok(g,i+1,1)==1 && rs_tok(g,i+2,0)==124) || (op==32 && (pop==126 || pop==83)) || op==83 || (op==66 && pop==32) || op==85 || op==114)) ? 1 : 0;

fn rs_span_go(s:ints,i:int,g:ints,op:int,h:int,count:int,ref:int,trap:int,x:int,ne0:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let can_nxt=i+1<count && rs_tg(s,i+1)==0 ? 1 : 0,
        nop=can_nxt==1 ? rs_tok(g,i+1,0) : -1,
        f_66_as=rs_f66as_calc(s,i,g,op,count,ref,trap,x,can_nxt,nop)
    in rs_span_go2(s,i,g,op,h,count,ne0,f_66_as,can_nxt,nop,x);
fn rs_span_chk(s:ints,i:int,g:ints,op:int,at:int,n:int,j:int,t:int,h:int,count:int,ref:int,trap:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let nt=op!=29 && op!=27 && op!=28 ? 1 : 0,
        f302=op==302 || op==307 ? 1 : 0,
        el=rs_eff_len(op,x,trap,n),
        ne0=op==303 && (trap==rs_get(s,13) || trap==rs_get(s,14)) ? (x>=1 && x<=15 ? 16 : 23) : el
    in op<0 || op>307 || (nt==1 && (at<1232 || n<0 || n>128 || rs_base(g)+at+n>ints_len(g))) ||
       h<0 || h+el>=1835008 || ((f302==1 || op==303) && (x<1 || x>24)) ||
       (f302==1 && (trap<0 || trap>1024)) ||
       ((op==32 || op==33 || op==34) && (x<0 || x>1024)) ||
       ((op==40 || op==54) && (x<0 || x>10100)) ||
       (nt==1 && j>=0 && op!=300 && op!=301 && (ref<0 || ref>=count || j+4>n)) ||
       (nt==1 && t>=0 && (trap<0 || trap>=count || t+4>n)) ? rs_bad(s) :
    rs_span_go(s,i,g,op,h,count,ref,trap,x,ne0);
fn rs_span(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let op=rs_tok(g,i,0) in
    rs_span_chk(s,i,g,op,rs_tbl(g,op,0),rs_tbl(g,op,1),rs_tbl(g,op,2),rs_tbl(g,op,3),rs_get(s,1),rs_get(g,1),rs_tok(g,i,3),rs_tok(g,i,2),rs_tok(g,i,1));

fn rs_q(v:int) -> int =
  let a=rs_q4(v,1048576), r1=v-268435456*a,
      b=rs_q4(r1,65536), r2=r1-16777216*b,
      c=rs_q4(r2,4096), r3=r2-1048576*c,
      d=rs_q4(r3,256), r4=r3-65536*d,
      e=rs_q4(r4,16), r5=r4-4096*e,
      f=rs_q4(r5,1) in
  1048576*a+65536*b+4096*c+256*d+16*e+f;
fn rs_byte_go(i:int,v:int,q0:int,q1:int,q2:int) -> int =
  i==0 ? v-256*q0 : i==1 ? q0-256*q1 : i==2 ? q1-256*q2 : q2;

fn rs_byte(x:int,i:int) -> int =
  let y=rs_clip(x,-2147483648,2147483647),v=y<0 ? 4294967296+y : y,
      q0=rs_q(v),q1=rs_q(q0)
  in rs_byte_go(i,v,q0,q1,rs_q(q1));
fn rs_piece(w:int,a:int,b:int,c:int,j:int,t:int) -> int =
  w>=0 ? w : w< -20 ? -1 :
  w>= -4 ? rs_byte(a,-w-1) : w>= -8 ? rs_byte(b,-w-5) : w>= -12 ? rs_byte(c,-w-9) :
  w>= -16 ? rs_byte(j,-w-13) : rs_byte(t,-w-17);
fn rs_fill_go(s:ints,i:int,base:int,v:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = v<0 || v>255 ? rs_bad(s) : ints_set(s,262144+base+i,v);

fn rs_fill(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_fill_go(s,i,rs_get(s,5),rs_piece(rs_get(g,rs_get(s,4)+i),rs_get(s,6),rs_get(s,7),rs_get(s,8),rs_get(s,9),rs_get(s,10)));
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
  = rs_put_i32(rs_put_i32(rs_put_i32(s,o,a),o+4,b),o+8,c);
fn rs_w4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_w2(rs_w2(s,o,a,b),o+8,c,d);
fn rs_emit_call_stub(s:ints,p:int,tgt:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in rs_b1w(s,o,232,tgt-(p+5));
fn rs_emit_stub_load_trap(s:ints,p:int,tgt:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s1=iterate(rs_emit_pin_ls,4,s,p,1),o=262144+p+16 in
    tgt<0 ? ints_set(s1,o,195) :
    rs_w3(s1,o,1976730952,-379993343,tgt-(p+28));
fn rs_emit_tramp(s:ints,k:int,base:int,lt_off:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=k+1,p=base+11*k,o=262144+p in
    rs_put_i32(rs_put_i32(rs_put_i32(s,o,-998029223),o+4,8*x+15290624),o+7,lt_off-(p+11));
fn rs_trap_cnt(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=rs_tok(g,i,0),y=rs_tok(g,i,2),count=rs_get(g,1) in
    op==303 && y>=0 && y<count ? ints_set(s,1048576+y,rs_get(s,1048576+y)+1) : s;
fn rs_trap_best0(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=rs_get(s,1048576+i) in
    c>rs_get(s,15) ? rs_set2(s,13,i,15,c) : s;
fn rs_trap_best1(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=rs_get(s,1048576+i) in
    i!=rs_get(s,13) && c>rs_get(s,15) ? rs_set2(s,14,i,15,c) : s;
fn rs_emit_pin_go(s:ints,op:int,x:int,b:int,ps:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==32 || op==33 ?
      (x==0 ? ints_set(s,b,ps) : rs_b2(s,b,65,ps+x)) :
    rs_put_i32(s,b,(x==0?72:76)+35584+(28+8*x)*65536+603979776);

fn rs_emit_pin_local(s:ints,p:int,op:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_emit_pin_go(s,op,x,262144+p,op==32?83:91);
fn rs_emit_eq(s:ints,p:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in rs_b2(rs_put_i32(rs_w4(rs_w4(s,o,1480677697,1465276505,1976121676,-964081647),o+16,-54032052,-1810913549,-1061810240,-1070529813),o+32,131+240*256+x*65536+95*16777216),o+36,94,80);
fn rs_emit_rodata_lea(s:ints,p:int,x:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=(rbase+x)-(p+7),b=262144+p in
    let b0=rs_byte(d,0) in rs_w2(s,b,363848+(b0>=128?b0-256:b0)*16777216,rs_byte(d,1)+rs_byte(d,2)*256+rs_byte(d,3)*65536+1342177280);
fn rs_align16_go(v:int,rem:int) -> int =
  rem==0 ? v : v+(16-rem);

fn rs_align16(v:int) -> int =
  let lo=v-256*rs_q(v),r1=lo-(lo>=128?128:0),r2=r1-(r1>=64?64:0),r3=r2-(r2>=32?32:0) in
  rs_align16_go(v,r3-(r3>=16?16:0));
fn rs_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,262144+to+i,rs_get(g,from+i));
fn rs_emit_concat(s:ints,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,
        s1=rs_w4(rs_w4(rs_w4(s,o,1480677697,1465276505,1293388620,74830469),o+16,139955532,924618060,2010790221,-752267977),o+32,2010724684,-886486737,2010724685,-745976537),
        s2=rs_w4(rs_w4(s1,o+48,1222084940,-1991719287,-1527513910,1288079692),o+64,-1527527031,1610254665,394873950,1103757644) in
    rs_s3(rs_w3(s2,o+80,199971411,-1070506401,442),o+92,0,201,195);
fn rs_put_i32(s:ints,b:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let y=rs_clip(x,-2147483648,2147483647), v=y<0 ? 4294967296+y : y,
        q0=rs_q(v), q1=rs_q(q0), q2=rs_q(q1) in
    rs_s4(s,b,v-256*q0,q0-256*q1,q1-256*q2,q2);
fn rs_b2_dr(s:ints,o:int,a:int,dr:int) -> ints ensures ints_len(result)==ints_len(s) = dr==2 ? ints_set(s,o+2,89) : s;
fn rs_w1b_dr(s:ints,o:int,dr:int) -> ints ensures ints_len(result)==ints_len(s) = dr==0 ? ints_set(s,o+5,80) : s;
fn rs_66_dr(s1:ints,o:int,a:int,b:int,dr:int) -> ints ensures ints_len(result)==ints_len(s1) = dr==0 ? ints_set(s1,o+rs_len_66(a,b)-1,80) : s1;
fn rs_emit_66_go(s:ints,o:int,a:int,b:int,dr:int,rcx:int) -> ints ensures ints_len(result)==ints_len(s) =
 b==0 && a>=0 && a<=127 && (dr==0 || (dr==2 && a>=1)) ? rs_b2_dr(rs_b2(s,o,106,a),o,a,dr) :
 rs_66_dr(b==0 ? (a==0 ? rs_b2(s,o,49,192+9*rcx) : rs_b1w(s,o,184+rcx,a)) : b==-1 && a<0 ? rs_put_i32(rs_put_i32(s,o,12633928+rcx*65536),o+3,a) : rs_w2(rs_b2(s,o,72,184+rcx),o+2,a,b),o,a,b,dr);

fn rs_emit_66(s:ints,p:int,a:int,b:int,dr:int) -> ints ensures ints_len(result)==ints_len(s) =
 rs_emit_66_go(s,262144+p,a,b,dr,dr==2?1:0);
fn rs_emit_3233_go(s:ints,a:int,o:int,b0:int,b1:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = a>=-128 && a<=127 ? ints_set(rs_b2(s,o,b0,b1),o+2,a<0?256+a:a) :
    rs_put_i32(rs_b2(s,o,b0,b1+64),o+2,a);

fn rs_emit_3233(s:ints,p:int,a:int,pop:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_emit_3233_go(s,a,262144+p,pop==1?143:255,pop==1?69:117);
fn rs_emit_as_imm(s:ints,p:int,sub:int,imm:int,dr:int,sk:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,
        m1=sk==1?(sub==1?1355349832:1354825544):dr==0?(sub==1?604831560:604307272):(sub==1?-922793896:-1057011624),
        m2=sk==1?(sub==1?15237960:12616520)+imm*16777216:dr==0?(sub==1?606896968:604275528):(sub==1?-394049448:-1065138088),
        b=sk==1?80:imm in
    imm==1 ? rs_put_i32(s,o,m1) : rs_w1b(s,o,m2,b);
fn rs_emit_1245(s:ints,p:int,k:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in ints_set(rs_w1b(s,o,k,200),o+5,80);
fn rs_emit_8183(s:ints,p:int,m:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p in
    rs_w3(s,o,961042521,m,1354806799);
fn rs_emit_arr_tail(s:ints,o:int,t:int,is_st:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s2=rs_put_i32(rs_w1b(rs_put_i32(s,o,71339340),o+4,267401545,135),o+9,t) in
    is_st==1 ? rs_s3(s2,o+13,137,12,7) : rs_put_i32(s2,o+13,1342637195);
fn rs_4054_hdr(s:ints,o:int,a:int,is_st:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = is_st==0 ? (a==0 ? rs_put_i32(s,o,12618072) : a>=1 && a<=127 ? rs_w2(s,o,1220577624,49283+a*65536) : rs_put_i32(rs_w1b(s,o,1220577624,5),o+5,a)) :
               (a==0 ? rs_b2(s,o,89,88) : a>=1 && a<=127 ? rs_w2(s,o,-1064740775,12616520+a*16777216) : rs_put_i32(rs_b2(rs_put_i32(s,o,-1064740775),o+4,72,5),o+6,a));
fn rs_emit_40(s:ints,p:int,a:int,t:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,off=a==0?3:a>=1&&a<=127?7:9,dt=a==0?6:a>=1&&a<=127?2:0 in
    rs_emit_arr_tail(rs_4054_hdr(s,o,a,0),o+off,t+dt,0);
fn rs_emit_54(s:ints,p:int,a:int,t:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let o=262144+p,off=a==0?2:a>=1&&a<=127?8:10,dt=a==0?8:a>=1&&a<=127?2:0 in
    rs_emit_arr_tail(rs_4054_hdr(s,o,a,1),o+off,t+dt,1);
fn rs_303_s3(s2:ints,o:int,a:int,sp:int) -> ints ensures ints_len(result)==ints_len(s2) = sp==1 ? rs_put_i32(s2,o+10,12878664+a*16777216) : rs_put_i32(rs_put_i32(s2,o+10,12878152),o+13,a);
fn rs_303_tail(s3:ints,o:int,p:int,t:int,k:int,is_t0:int,is_t1:int,stub_save:int) -> ints ensures ints_len(result)==ints_len(s3) = (is_t0==1 || is_t1==1) ? ints_set(rs_b1w(s3,o+17,232,(is_t0==1?stub_save+42:stub_save+70)-(p+22)),o+22,80) : ints_set(rs_put_i32(rs_put_i32(rs_b1w(s3,o+k,232,(stub_save+22)-(p+k+5)),o+k+5,34063),o+k+7,t),o+k+11,80);
fn rs_emit_303_go(s2:ints,o:int,p:int,x:int,a:int,t:int,is_t0:int,is_t1:int,sp:int,stub_save:int) -> ints
  ensures ints_len(result)==ints_len(s2)
  = (is_t0==1 || is_t1==1) && x>=1 && sp==1 ? ints_set(rs_b1w(s2,o+10,232,((is_t0==1?stub_save+98:stub_save+263)+11*(x-1))-(p+15)),o+15,80) :
    rs_303_tail(rs_303_s3(s2,o,a,sp),o,p,t,sp==1?14:17,is_t0,is_t1,stub_save);

fn rs_emit_303(s:ints,p:int,x:int,a:int,j:int,t:int,y:int,stub_save:int) -> ints ensures ints_len(result)==ints_len(s) =
 let o=262144+p,is_t0=y==rs_get(s,13)?1:0,is_t1=is_t0==0 && y==rs_get(s,14)?1:0,sp=a<=127?1:0,s2=rs_b1w(rs_b1w(s,o,232,stub_save-(p+5)),o+5,232,j) in
 rs_emit_303_go(s2,o,p,x,a,t,is_t0,is_t1,sp,stub_save);
fn rs_is_cmp8x(op:int) -> int =
  op>=81 && op<=89 && op!=86 && op!=88 ? 1 : 0;
fn rs_jcc_inv(pop:int) -> int =
  pop==81 ? 5 : pop==82 ? 4 : pop==83 ? 13 : pop==84 ? 3 : pop==85 ? 14 : pop==87 ? 15 : 12;
fn rs_emit_lea12(s:ints,p:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_w1b_dr(rs_w1b(s,262144+p,76366168,132),262144+p,dr);
fn rs_emit_126(s:ints,p:int,dr:int,shl:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = shl==1 ? rs_w1b_dr(rs_w1b(s,262144+p,-524203944,2),262144+p,dr) :
    rs_s3(rs_put_i32(s,262144+p,256399449),262148+p,175,193,80);
fn rs_1245_as(s:ints,i:int,g:ints,op:int,raw:int,p:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f=op==124?rs_f124(raw):0 in
    f==1 ? s : rs_emit_as_imm(s,p,op-124,f>1?f-1:rs_tok(g,i-1,1),dr,rs_is_skip(rs_rw(s,i-1)));

fn rs_1245(s:ints,i:int,g:ints,op:int,raw:int,p:int,sk:int,dr:int,l12:int,p66as:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==124 && l12==1 ? rs_emit_lea12(s,p,dr) :
    p66as==1 ? rs_1245_as(s,i,g,op,raw,p,dr) :
    op==124 && sk==1 ? rs_put_i32(s,262144+p,dr==0?604242248:-939440039) :
    dr==0 && sk==0 ? rs_w1b(s,262144+p,op==124?201410649:204032089,36) :
    rs_emit_1245(s,p,op==124?21518425:692607065);
fn rs_write_op_as2(s:ints,i:int,g:ints,op:int,p:int,n:int,sk:int,f814:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==26 ? ints_set(s,262144+p,88) :
    rs_is_cmp8x(op)==1 && f814==1 ? (sk==1 ? rs_put_i32(s,262144+p,-935770024) : rs_w1b(s,262144+p,961042521,200)) :
    op==81 ? rs_emit_8183(s,p,-1064038456) :
    op==303 ? rs_emit_303(s,p,rs_get(s,8),rs_get(s,6),rs_get(s,9),rs_get(s,10),rs_tok(g,i,2),rs_get(s,12)) :
    iterate(rs_fill,n,s,g);

fn rs_write_op_as(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==124 || op==125 ? rs_1245(s,i,g,op,raw,rs_get(s,5),sk,dr,rs_is_l12(s,g,i,op),rs_p66as(s,i)) :
    rs_write_op_as2(s,i,g,op,rs_get(s,5),n,sk,rs_f25(raw));

fn rs_emit_4(s:ints,o:int,j:int,jb:int,p814:int,sh:int,jcc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = p814==1 ? (sh==1 ? rs_b2(s,o,112+jcc,jb) : rs_put_i32(rs_b2(s,o,15,128+jcc),o+2,j)) :
              (sh==1 ? rs_w1b(s,o,1958774104,jb) : rs_put_i32(rs_w1b(s,o,264275288,132),o+5,j));
fn rs_emit_5(s:ints,g:ints,i:int,op:int,o:int,j:int,jb:int,f66as:int,sh:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_is_and5(g,i,op,rs_tok(g,i,3),rs_get(g,1))==1 ? s :
    f66as==1 ? rs_b2(s,o,235,2) :
    sh==1 ? rs_b2(s,o,235,jb) : rs_b1w(s,o,233,j);
fn rs_write_op_hi2(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,o:int,j:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==13 && rs_is_i32e(s,g,i,op)==1 ? rs_put_i32(rs_w1b(rs_put_i32(s,o,-933017512),o+4,264780104,133),o+9,j) :
    op==83 && rs_no25(raw)<16777216 ? rs_emit_8183(s,p,-1063514168) :
    op==126 ? rs_emit_126(s,p,dr,rs_p66as(s,i)) :
    op==167 ? rs_put_i32(s,o,1354795352) :
    op==172 ? rs_w1b(s,o,-1067235240,80) :
    rs_write_op_as(s,i,g,op,raw,n,sk,dr);

fn rs_write_op_hi_go(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,o:int,j:int,jb:int,f66as:int,sh:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pi=rs_pi(g,i,op),p814=op==4 && pi>=0 ? rs_f25(rs_rw(s,pi)) : 0,jcc=p814==1 ? rs_jcc_inv(rs_tok(g,pi,0)) : 5 in
    f66as==1 && (op==83 || op==126 || op==167) ? s :
    op==4 ? rs_emit_4(s,o,j,jb,p814,sh,jcc) :
    op==5 ? rs_emit_5(s,g,i,op,o,j,jb,f66as,sh) :
    rs_write_op_hi2(s,i,g,op,raw,n,sk,dr,p,o,j);

fn rs_write_op_hi(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let p=rs_get(s,5),o=262144+p,j=rs_get(s,9),sh=rs_f124(raw)==1 ? 1 : 0,jb=j<0 ? 256+j : j,f66as=rs_f26(raw) in
    rs_write_op_hi_go(s,i,g,op,raw,n,sk,dr,p,o,j,jb,f66as,sh);
fn rs_write_op_mid(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,a:int,b:int,t:int,f66as:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==65 ? (rs_f25(raw)==1 ? s : rs_b2(s,262144+p,106,a)) :
    op==66 ? (f66as==1 ? s : rs_emit_66(s,p,a,b,dr)) :
    op==167 && sk==1 && rs_prev_l12(s,g,i,op)==1 ? (dr==1 ? s : ints_set(s,262144+p,80)) :
    sk==1 && (op!=124 || (i>0 && rs_is_drop(rs_rw(s,i-1))==2)) ? iterate(rs_fill,n-1,s,g) :
    op==32 || op==33 ? rs_emit_3233(s,p,a,op-32) :
    op==40 ? rs_emit_40(s,p,a,t) :
    op==54 ? rs_emit_54(s,p,a,t) :
    rs_write_op_hi(s,i,g,op,raw,n,sk,dr);
fn rs_write_op_go(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int,p:int,a:int,b:int,x:int,t:int,f66as:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==28 ? rs_emit_concat(s,p) :
    op==29 ? rs_emit_eq(s,p,x) :
    op==27 ? rs_emit_rodata_lea(s,p,x,rs_get(s,11)) :
    rs_is_pin_op(op,x)==1 ? rs_emit_pin_local(s,p,op,x) :
    op==302 || op==307 ? rs_emit_call_stub(iterate(rs_fill,n,s,g),p+n,rs_get(s,12)+22) :
    rs_write_op_mid(s,i,g,op,raw,n,sk,dr,p,a,b,t,f66as);

fn rs_write_op(s:ints,i:int,g:ints,op:int,raw:int,n:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_write_op_go(s,i,g,op,raw,n,sk,dr,rs_get(s,5),rs_get(s,6),rs_get(s,7),rs_get(s,8),rs_get(s,10),rs_f26(raw));
fn rs_write_go(s:ints,i:int,g:ints,op:int,x:int,y:int,ref:int,raw:int,p:int,sk:int,dr:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=rs_base(g)+rs_tbl(g,op,0)+sk,n=rs_tbl(g,op,1),
        frame=op==302 || op==307,tot=x+y<4 ? 4 : x+y,
        a=frame ? 8*tot : op==303 ? 8*x : op==32 || op==33 || op==34 ? -8*(x+1) : x,
        b=frame ? tot : y,
        tref=rs_tref(g,i,op,ref,rs_get(g,1)),
        jt=op==300 ? 16384 : op==301 ? 17408 : rs_off(rs_rw(s,tref)),
        p814=rs_p814(s,g,i,op),
        sh=(op==4 || op==5) && rs_f124(raw)==1 ? 1 : 0,
        j=rs_is_i32e(s,g,i,op)==1 ? jt-p-13 : jt-p-(op==303?6:sh==1?(op==4?(p814==1?2:5):2):(p814==1?2:rs_tbl(g,op,2)-sk))-(sh==1?0:4),
        t=rs_off(rs_rw(s,y))-p-(op==303?(x<=15?21:24):rs_tbl(g,op,3)-sk)-4
    in rs_write_op(rs_s3(rs_s4(s,4,at,p,a,b),8,x,j,t),i,g,op,raw,n,sk,dr);
fn rs_write(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let raw=rs_rw(s,i) in
    rs_write_go(s,i,g,rs_tok(g,i,0),rs_tok(g,i,1),rs_tok(g,i,2),rs_tok(g,i,3),raw,rs_off(raw),rs_is_skip(raw),rs_is_drop(raw));

fn rs_pub_copy(s:ints,g:ints,pfrom:int,rbase:int,plen:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = plen>0 ? iterate(rs_copy_pool,plen,s,g,pfrom,rbase) : s;
fn rs_publish_go(s:ints,entry:int,g:ints,pfrom:int,plen:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 || rs_get(s,1)<1 ? s :
    rs_s3(rs_pub_copy(s,g,pfrom,rbase,plen),1,rbase+(plen>0?plen:0),rs_off(rs_rw(s,entry)),1);

fn rs_publish(s:ints,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pfrom=rs_base(g)+1963 in
    rs_publish_go(s,entry,g,pfrom,ints_len(g)-pfrom,rs_get(s,11));
fn rs_after_stubs(s:ints,code_end:int,t0:int,t1:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(rs_emit_tramp,15,iterate(rs_emit_tramp,15,rs_emit_stub_load_trap(rs_emit_stub_load_trap(rs_put_i32(iterate(rs_emit_pin_ls,4,rs_b2(rs_put_i32(iterate(rs_emit_pin_ls,4,s,code_end,0),262144+code_end+16,609520968),262144+code_end+20,8,195),code_end+22,1),262144+code_end+38,-1009613496),code_end+42,t0),code_end+70,t1),code_end+98,code_end+42),code_end+263,code_end+70);

fn rs_after_span_go(s:ints,count:int,entry:int,g:ints,code_end:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rbase>1835008 ? rs_bad(s) :
    let y0=rs_get(s,13),y1=rs_get(s,14) in
    rs_publish(iterate(rs_write,count,rs_after_stubs(rs_b2(s,11,rbase,code_end),code_end,y0>=0?rs_off(rs_rw(s,y0)):-1,y1>=0?rs_off(rs_rw(s,y1)):-1),g),entry,g);

fn rs_after_span(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let code_end=rs_get(s,1) in
    rs_after_span_go(s,count,entry,g,code_end,rs_align16(code_end+428));
fn rs_mark_short_go(s:ints,i:int,g:ints,op:int,raw:int,p:int,count:int,ref:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let tref=rs_tref(g,i,op,ref,count),
        jt=rs_off(rs_rw(s,tref)),
        p814=rs_p814(s,g,i,op),
        end_off=op==4 ? (p814==1 ? 6 : 9) : 5,
        j0=jt-p-end_off
    in (op==5 || p814==1 || rs_is_skip(raw)==0) && j0>=-128 && j0<=123 ? ints_set(s,16+i,raw+67108864) : s;

fn rs_mark_short(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=rs_tok(g,i,0) in
    rs_get(s,0)!=1 || (op!=4 && op!=5) ? s :
    let raw=rs_rw(s,i),p=rs_off(raw),count=rs_get(g,1) in
    op==5 && (rs_f26(raw)==1 || rs_is_and5(g,i,op,rs_tok(g,i,3),count)==1) ? s :
    let ref=rs_tok(g,i,3) in
    ref<0 || ref>=count ? s :
    rs_mark_short_go(s,i,g,op,raw,p,count,ref);
fn rs_reoff(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 ? s :
    let count=rs_get(g,1),raw=rs_rw(s,i),old_p=rs_off(raw),
        op=rs_tok(g,i,0),
        nxt_p=i+1<count ? rs_off(rs_rw(s,i+1)) : rs_get(s,15),
        old_len=nxt_p-old_p,
        sh=(op==4 || op==5) && rs_f124(raw)==1 ? 1 : 0,
        new_len=old_len-(sh==1 ? (op==4 ? 4 : 3) : 0),
        new_p=rs_get(s,1)
    in rs_set2(s,16+i,(raw-old_p)+new_p,1,new_p+new_len);
fn rs_run_passes(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let s_sh=iterate(rs_mark_short,count,iterate(rs_span,count,ints_set(iterate(rs_mark_tgt,count,iterate(rs_trap_best1,count,ints_set(iterate(rs_trap_best0,count,iterate(rs_trap_cnt,count,rs_s3(ints_set(rs_b2(s,0,1,0),3,0),13,-1,-1,0),g)),15,0)),g),15,0),g),g)
    in rs_after_span(iterate(rs_reoff,count,rs_set2(s_sh,15,rs_get(s_sh,1),1,0),g),count,entry,g);

fn gs_lower_record_ops_native(s:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=rs_get(g,1),entry=rs_get(g,2),n=rs_get(g,3)
    in ints_len(s)!=2097152 || ints_len(g)>1048576 || rs_get(g,0)!=91001 || count<1 || count>200000 ||
    entry<0 || entry>=count || n<1 || n>512 || rs_base(g)+1232>ints_len(g) ? s :
    rs_run_passes(s,count,entry,g);

