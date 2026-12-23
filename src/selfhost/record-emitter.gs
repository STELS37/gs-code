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
    op<0 || op>307 || (op!=29 && op!=27 && op!=28 && (at<1232 || n<0 || n>128 || rs_base(g)+at+n>ints_len(g))) ||
    h<0 || h+n>=1835008 || ((op==302 || op==307 || op==303) && (x<1 || x>24)) ||
    ((op==302 || op==307) && (trap<0 || trap>1024)) ||
    ((op==32 || op==33 || op==34) && (x<0 || x>1024)) ||
    ((op==40 || op==54) && (x<0 || x>10100)) ||
    (op!=29 && op!=27 && op!=28 && j>=0 && op!=300 && op!=301 && (ref<0 || ref>=count || j+4>n)) ||
    (op!=29 && op!=27 && op!=28 && t>=0 && (trap<0 || trap>=count || t+4>n)) ? ints_set(s,0,0) :
      ints_set(ints_set(s,16+i,h),1,h+(op==28 ? 95 : op==29 ? 38 : op==27 ? 8 : n));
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
fn rs_cb0(i:int) -> int = i==0?65 : i==1?89 : i==2?65 : i==3?88 : i==4?89 : i==5?88 : i==6?86 : i==7?87 : i==8?76 : i==9?139 : i==10?23 : i==11?77 : i==12?133 : i==13?210 : i==14?117 : i==15?4 : i==16?76 : i==17?141 : i==18?87 : i==19?8 : i==20?76 : i==21?141 : i==22?28 : 55;
fn rs_cb1(i:int) -> int = i==24?77 : i==25?57 : i==26?218 : i==27?119 : i==28?55 : i==29?77 : i==30?41 : i==31?211 : i==32?76 : i==33?57 : i==34?217 : i==35?119 : i==36?47 : i==37?73 : i==38?41 : i==39?203 : i==40?77 : i==41?57 : i==42?217 : i==43?119 : i==44?39 : i==45?77 : i==46?137 : 211;
fn rs_cb2(i:int) -> int = i==48?76 : i==49?137 : i==50?215 : i==51?72 : i==52?137 : i==53?198 : i==54?72 : i==55?137 : i==56?202 : i==57?252 : i==58?243 : i==59?164 : i==60?76 : i==61?137 : i==62?198 : i==63?76 : i==64?137 : i==65?201 : i==66?243 : i==67?164 : i==68?73 : i==69?137 : i==70?250 : 95;
fn rs_cb3(i:int) -> int = i==72?94 : i==73?76 : i==74?137 : i==75?23 : i==76?76 : i==77?1 : i==78?202 : i==79?65 : i==80?83 : i==81?82 : i==82?235 : 11;
fn rs_cb4(i:int) -> int = i==84?95 : i==85?94 : i==86?49 : i==87?192 : i==88?186 : i==89?1 : i==90?0 : i==91?0 : i==92?0 : i==93?201 : 195;
fn rs_concat_b(i:int) -> int = i<24 ? rs_cb0(i) : i<48 ? rs_cb1(i) : i<72 ? rs_cb2(i) : i<84 ? rs_cb3(i) : rs_cb4(i);
fn rs_eq_b0(i:int) -> int = i==0?65 : i==1?89 : i==2?65 : i==3?88 : i==4?89 : i==5?88 : i==6?86 : i==7?87 : i==8?76 : i==9?57 : i==10?201 : i==11?117 : i==12?17 : i==13?72 : i==14?137 : i==15?198 : i==16?76 : i==17?137 : 199;
fn rs_eq_b1(i:int,x:int) -> int = i==19?252 : i==20?243 : i==21?166 : i==22?15 : i==23?148 : i==24?192 : i==25?15 : i==26?182 : i==27?192 : i==28?235 : i==29?2 : i==30?49 : i==31?192 : i==32?131 : i==33?240 : i==34?x : i==35?95 : i==36?94 : 80;
fn rs_emit_eq(s:ints,i:int,p:int,x:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,262144+p+i,i<19 ? rs_eq_b0(i) : rs_eq_b1(i,x));
fn rs_emit_rodata_lea(s:ints,p:int,x:int,rbase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=(rbase+x)-(p+7),b=262144+p in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,b,72),b+1,141),b+2,5),b+3,rs_byte(d,0)),b+4,rs_byte(d,1)),b+5,rs_byte(d,2)),b+6,rs_byte(d,3)),b+7,80);
fn rs_align16(v:int) -> int =
  let lo=v-256*rs_q(v),
      a=lo>=128?128:0,r1=lo-a,b=r1>=64?64:0,r2=r1-b,c=r2>=32?32:0,r3=r2-c,d=r3>=16?16:0,
      rem=r3-d
  in rem==0 ? v : v+(16-rem);
fn rs_copy_pool(s:ints,i:int,g:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,262144+to+i,rs_get(g,from+i));
fn rs_emit_concat(s:ints,i:int,p:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,262144+p+i,rs_concat_b(i));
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
    in rs_get(s,0)!=1 ? s :
    op==28 ? iterate(rs_emit_concat,95,s,p) :
    op==29 ? iterate(rs_emit_eq,38,s,p,x) :
    op==27 ? rs_emit_rodata_lea(s,p,x,rs_get(s,11)) :
    iterate(rs_fill,n,w,g);
fn rs_publish(s:ints,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let pfrom=rs_base(g)+1963,plen=ints_len(g)-pfrom,rbase=rs_get(s,11) in
    rs_get(s,0)!=1 || rs_get(s,1)<1 ? s :
    plen>0 ? ints_set(ints_set(ints_set(iterate(rs_copy_pool,plen,s,g,pfrom,rbase),1,rbase+plen),2,rs_get(s,16+entry)),3,1) :
    ints_set(ints_set(s,2,rs_get(s,16+entry)),3,1);
fn rs_after_span(s:ints,count:int,entry:int,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = rs_publish(iterate(rs_write,count,ints_set(s,11,rs_align16(rs_get(s,1))),g),entry,g);
fn gs_lower_record_ops_native(s:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=rs_get(g,1),entry=rs_get(g,2),n=rs_get(g,3)
    in ints_len(s)!=2097152 || ints_len(g)>1048576 || rs_get(g,0)!=91001 || count<1 || count>200000 ||
    entry<0 || entry>=count || n<1 || n>512 || rs_base(g)+1232>ints_len(g) ? s :
    rs_after_span(iterate(rs_span,count,ints_set(ints_set(ints_set(s,0,1),1,0),3,0),g),count,entry,g);
