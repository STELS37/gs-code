// Reusable bounded x86 record-op lowering. Input contains typed operations
// and recipes, not target code. Registers rdi/rsi are owner and full byte
// extent; private vector ABI rdx, stack frame and rax/rdx value+status.
// Output [0]=receipt,[1]=bytes,[2]=entry, bytes in owner[1024...].
fn rs_get(s:ints,i:int) -> int = ints_get(s,i,0);
fn rs_clip(x:int,a:int,b:int) -> int = x<a || x>b ? 0 : x;
fn rs_tok(g:ints,i:int,k:int) -> int = rs_get(g,4+5*i+k);
fn rs_base(g:ints) -> int = 4+5*rs_get(g,1);
fn rs_tbl(g:ints,op:int,k:int) -> int = rs_get(g,rs_base(g)+4*op+k);
fn rs_span(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=rs_tok(g,i,0),at=rs_tbl(g,op,0),n=rs_tbl(g,op,1),j=rs_tbl(g,op,2),t=rs_tbl(g,op,3),
        h=rs_get(s,1),count=rs_get(g,1),ref=rs_tok(g,i,3),trap=rs_tok(g,i,2),x=rs_tok(g,i,1)
    in rs_get(s,0)!=1 ? s :
    op<0 || op>307 || at<1232 || n<0 || n>128 || rs_base(g)+at+n>ints_len(g) ||
    h<0 || h+n>=1835008 || ((op==302 || op==307 || op==303) && (x<1 || x>24)) ||
    ((op==302 || op==307) && (trap<0 || trap>1024)) ||
    ((op==32 || op==33 || op==34) && (x<0 || x>1024)) ||
    ((op==40 || op==54) && (x<0 || x>10100)) ||
    (j>=0 && op!=300 && op!=301 && (ref<0 || ref>=count || j+4>n)) ||
    (t>=0 && (trap<0 || trap>=count || t+4>n)) ? ints_set(s,0,0) :
      ints_set(ints_set(s,16+i,h),1,h+n);
fn rs_q4(r:int,s:int) -> int =
  let a=r>=2048*s ? 8 : 0, r1=r-256*s*a,
      b=r1>=1024*s ? 4 : 0, r2=r1-256*s*b,
      c=r2>=512*s ? 2 : 0, r3=r2-256*s*c,
      d=r3>=256*s ? 1 : 0 in
  a+b+c+d;
fn rs_q(v:int) -> int =
  let a=rs_q4(v,1048576), r1=v-268435456*a,
      b=rs_q4(r1,65536), r2=r1-16777216*b,
      c=rs_q4(r2,4096), r3=r2-1048576*c,
      d=rs_q4(r3,256), r4=r3-65536*d,
      e=rs_q4(r4,16), r5=r4-4096*e,
      f=rs_q4(r5,1) in
  1048576*a+65536*b+4096*c+256*d+16*e+f;
fn rs_byte(x:int,i:int) -> int =
  let y=rs_clip(x,-2147483648,2147483647),v=y<0 ? 4294967296+y : y,
      q0=rs_q(v),q1=rs_q(q0),q2=rs_q(q1)
  in i==0 ? v-256*q0 : i==1 ? q0-256*q1 : i==2 ? q1-256*q2 : q2;
fn rs_piece(w:int,a:int,b:int,c:int,j:int,t:int) -> int =
  w>=0 ? w : w< -20 ? -1 :
  w>= -4 ? rs_byte(a,-w-1) : w>= -8 ? rs_byte(b,-w-5) : w>= -12 ? rs_byte(c,-w-9) :
  w>= -16 ? rs_byte(j,-w-13) : rs_byte(t,-w-17);
fn rs_fill(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=rs_get(s,4),base=rs_get(s,5),a=rs_get(s,6),b=rs_get(s,7),c=rs_get(s,8),j=rs_get(s,9),t=rs_get(s,10),
        v=rs_piece(rs_get(g,at+i),a,b,c,j,t)
    in v<0 || v>255 ? ints_set(s,0,0) : ints_set(s,262144+base+i,v);
fn rs_write(s:ints,i:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=rs_tok(g,i,0),x=rs_tok(g,i,1),y=rs_tok(g,i,2),ref=rs_tok(g,i,3),
      p=rs_get(s,16+i),at=rs_base(g)+rs_tbl(g,op,0),n=rs_tbl(g,op,1),jo=rs_tbl(g,op,2),to=rs_tbl(g,op,3),
      frame=op==302 || op==307,
      a=frame ? 8*(x+y) : op==303 ? 8*x : op==32 || op==33 || op==34 ? -8*(x+1) : x,
      b=frame ? x+y : y,c=x,
      jt=op==300 ? 16384 : op==301 ? 17408 : rs_get(s,16+ref),
      tt=rs_get(s,16+y),j=jt-p-jo-4,t=tt-p-to-4,
      w=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,4,at),5,p),6,a),7,b),8,c),9,j),10,t)
    in rs_get(s,0)!=1 ? s : iterate(rs_fill,n,w,g);
fn rs_publish(s:ints,entry:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_get(s,0)!=1 || rs_get(s,1)<1 ? s : ints_set(ints_set(s,2,rs_get(s,16+entry)),3,1);
fn gs_lower_record_ops_native(s:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=rs_get(g,1),entry=rs_get(g,2),n=rs_get(g,3)
    in ints_len(s)!=2097152 || ints_len(g)>1048576 || rs_get(g,0)!=91001 || count<1 || count>200000 ||
    entry<0 || entry>=count || n<1 || n>512 || rs_base(g)+1232>ints_len(g) ? s :
    rs_publish(iterate(rs_write,count,iterate(rs_span,count,ints_set(ints_set(ints_set(s,0,1),1,0),3,0),g),g),entry);
