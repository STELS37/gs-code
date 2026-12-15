// Exact signed integer projection, little-endian radix 65536.
// A slot consists of one sign word and its physically admitted limb extent.
// Zero is normalized to sign zero. Every limb is a u16 lane, including
// the temporary carry. The machine planner keeps operands disjoint from
// the destination and chooses the extent from the mathematical expression.
fn bi_limb(s:ints,a:int,n:int,i:int)->int
  = i<0 || i>=n ? 0 : ints_get(s,a+1+i,0);
fn bi_nonzero_step(v:bool,i:int,s:ints,a:int)->bool
  = v || ints_get(s,a+1+i,0)!=0;
fn bi_nonzero(s:ints,a:int,n:int)->bool
  = iterate(bi_nonzero_step,n,false,s,a);
fn bi_negative(s:ints,a:int,n:int)->bool
  = ints_get(s,a,0)==1 && bi_nonzero(s,a,n);
fn bi_sign(s:ints,a:int,n:int)->int
  = bi_negative(s,a,n) ? -1 : bi_nonzero(s,a,n) ? 1 : 0;
fn bi_finish(s:ints,d:int,n:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d,negative && bi_nonzero(s,d,n) ? 1 : 0);
fn bi_copy_cell(s:ints,i:int,d:int,a:int,na:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d+1+i,bi_limb(s,a,na,i));
fn bi_copy(s:ints,d:int,nd:int,a:int,na:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_copy_cell,nd,s,d,a,na),d,nd,negative);
fn bi_neg(s:ints,d:int,nd:int,a:int,na:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_copy(s,d,nd,a,na,!bi_negative(s,a,na));
fn bi_compare_cell(c:int,i:int,s:ints,a:int,na:int,b:int,nb:int,n:int)->int
  = c!=0 ? c : let j=n-1-i,x=bi_limb(s,a,na,j),y=bi_limb(s,b,nb,j) in
    x<y ? -1 : x>y ? 1 : 0;
fn bi_magnitude_order(s:ints,a:int,na:int,b:int,nb:int)->int
  = let n=na>nb ? na : nb in iterate(bi_compare_cell,n,0,s,a,na,b,nb,n);
fn bi_order(s:ints,a:int,na:int,b:int,nb:int)->int
  = let x=bi_sign(s,a,na),y=bi_sign(s,b,nb) in
    x<y ? -1 : x>y ? 1 : x==0 ? 0 :
    x*bi_magnitude_order(s,a,na,b,nb);
fn bi_add_cell(s:ints,i:int,d:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let t=bi_limb(s,a,na,i)+bi_limb(s,b,nb,i)+ints_get(s,d,0),
      c=t>=65536 ? 1 : 0 in
    ints_set(ints_set(s,d+1+i,t-65536*c),d,c);
fn bi_sub_cell(s:ints,i:int,d:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let t=bi_limb(s,a,na,i)-bi_limb(s,b,nb,i)-ints_get(s,d,0),
      c=t<0 ? 1 : 0 in
    ints_set(ints_set(s,d+1+i,t+65536*c),d,c);
fn bi_add_magnitude(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_add_cell,nd,ints_set(s,d,0),d,a,na,b,nb),d,nd,negative);
fn bi_sub_magnitude(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_sub_cell,nd,ints_set(s,d,0),d,a,na,b,nb),d,nd,negative);
fn bi_add(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int,subtract:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = let x=bi_negative(s,a,na),y=bi_negative(s,b,nb)!=subtract in
    x==y ? bi_add_magnitude(s,d,nd,a,na,b,nb,x) :
    bi_magnitude_order(s,a,na,b,nb)>=0 ? bi_sub_magnitude(s,d,nd,a,na,b,nb,x) :
    bi_sub_magnitude(s,d,nd,b,nb,a,na,y);
// Reuse the source-owned exact byte quotient used by the x86 emitter.
// For an admitted 32-bit unsigned product-plus-carry, two byte
// quotients give the high half without any host division.
fn bi_high(n:int)->int
  ensures 0<=n && n<=4294967295 ? 0<=result && result<=65535 && 65536*result<=n && n<65536*(result+1) : true
  = let a=xc_digit(n,16777216),b=xc_digit(n-a*16777216,65536) in 256*a+b;
fn bi_clear(s:ints,i:int,d:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d+1+i,0);
fn bi_mul_cell(s:ints,j:int,d:int,a:int,b:int,i:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let at=d+1+i+j,t=ints_get(s,at,0)+ints_get(s,a+1+i,0)*ints_get(s,b+1+j,0)+ints_get(s,d,0),
      c=bi_high(t) in
    ints_set(ints_set(s,at,t-65536*c),d,c);
fn bi_mul_carry(s:ints,d:int,at:int,end:int)->ints
  ensures ints_len(result)==ints_len(s)
  = at<=end ? ints_set(s,at,ints_get(s,d,0)) : s;
fn bi_mul_row(s:ints,i:int,d:int,nd:int,a:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = i>=nd ? s : let n=nb<nd-i ? nb : nd-i in
    bi_mul_carry(iterate(bi_mul_cell,n,ints_set(s,d,0),d,a,b,i),d,d+1+i+n,d+nd);
fn bi_mul(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_mul_row,na,iterate(bi_clear,nd,s,d),d,nd,a,b,nb),d,nd,
      bi_negative(s,a,na)!=bi_negative(s,b,nb));
fn bi_truth(s:ints,a:int)->bool
  = ints_get(s,a+1,0)!=0;
fn bi_bool(s:ints,d:int,v:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,d,0),d+1,v ? 1 : 0);
fn bi_choose(s:ints,d:int,nd:int,c:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_truth(s,c) ? bi_copy(s,d,nd,a,na,bi_negative(s,a,na)) :
    bi_copy(s,d,nd,b,nb,bi_negative(s,b,nb));

fn bi_input(s:ints,a:int,n:int,top:int,boolean:bool)->bool
  = let sign=ints_get(s,a,2) in
    ints_get(s,a+n,65536)<=top &&
    (boolean ? sign==0 : sign==0 || sign==1 && bi_nonzero(s,a,n));
fn bi_predicate(c:int,op:int)->bool
  = op==0 ? c==0 : op==1 ? c!=0 : op==2 ? c<0 :
    op==3 ? c<=0 : op==4 ? c>0 : c>=0;
fn bi_compare(s:ints,d:int,a:int,na:int,b:int,nb:int,op:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_bool(s,d,bi_predicate(bi_order(s,a,na,b,nb),op));
fn bi_logic(s:ints,d:int,a:int,b:int,op:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_bool(s,d,op==0 ? bi_truth(s,a)&&bi_truth(s,b) :
    op==1 ? bi_truth(s,a)||bi_truth(s,b) : !bi_truth(s,a));
