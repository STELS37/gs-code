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
  = n>0 && (ints_get(s,a+n,0)!=0 || iterate(bi_nonzero_step,n-1,false,s,a));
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
// Significant extent is independent of the allocated limb capacity.
// Empty magnitudes need no product rows; zero rows need no writes.
fn bi_used_cell(n:int,i:int,s:ints,a:int,capacity:int)->int
  = n!=0 ? n : ints_get(s,a+capacity-i,0)!=0 ? capacity-i : 0;
fn bi_used(s:ints,a:int,n:int)->int
  = n<=0 ? 0 : ints_get(s,a+n,0)!=0 ? n : iterate(bi_used_cell,n-1,0,s,a,n-1);
fn bi_count_cell(count:int,i:int,s:ints,a:int)->int
  = count+(ints_get(s,a+1+i,0)!=0 ? 1 : 0);
fn bi_count(s:ints,a:int,n:int)->int
  = iterate(bi_count_cell,n,0,s,a);
fn bi_outer_first(s:ints,a:int,na:int,b:int,nb:int)->bool
  = na<16 || nb<16 ? na<=nb :
    bi_count(s,a,na)*nb<=bi_count(s,b,nb)*na;
fn bi_mul_nonzero_row(s:ints,i:int,d:int,nd:int,a:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,a+1+i,0)==0 ? s : bi_mul_row(s,i,d,nd,a,b,nb);
fn bi_school(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let cleared=iterate(bi_clear,nd,s,d) in
    na==0 || nb==0 ? ints_set(cleared,d,0) :
    bi_outer_first(s,a,na,b,nb) ? ints_set(iterate(bi_mul_nonzero_row,na,cleared,d,nd,a,b,nb),d,0) :
    ints_set(iterate(bi_mul_nonzero_row,nb,cleared,d,nd,b,a,na),d,0);
fn bi_mul_magnitude(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_school(s,d,nd,a,bi_used(s,a,na),b,bi_used(s,b,nb));
fn bi_mul(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(bi_mul_magnitude(s,d,nd,a,na,b,nb),d,nd,
      bi_negative(s,a,na)!=bi_negative(s,b,nb));
fn bi_product_sign(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(s,d,nd,bi_negative(s,a,na)!=bi_negative(s,b,nb));

// Differences of magnitude views may start at a limb, not a sign lane.
// Read only their magnitude coordinates. This is the subtractive
// Karatsuba identity; unlike additive splitting, differences never
// acquire an extra limb.
fn bi_difference(s:ints,d:int,nd:int,a:int,na:int,b:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_magnitude_order(s,a,na,b,nb)>=0 ?
      bi_sub_magnitude(s,d,nd,a,na,b,nb,false) :
      bi_sub_magnitude(s,d,nd,b,nb,a,na,true);
fn bi_merge_carry(t:int)->int
  ensures 0<=t && t<=196607 ? 0<=result && result<=2 && 65536*result<=t && t<65536*(result+1) : true
  = t>=131072 ? 2 : t>=65536 ? 1 : 0;
fn bi_merge_cell(s:ints,i:int,d:int,z0:int,n0:int,mid:int,nm:int,z2:int,n2:int,k:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let t=bi_limb(s,z0,n0,i)+bi_limb(s,mid,nm,i-k)+bi_limb(s,z2,n2,i-2*k)+ints_get(s,d,0),
      c=bi_merge_carry(t) in
    ints_set(ints_set(s,d+1+i,t-65536*c),d,c);
fn bi_merge(s:ints,d:int,nd:int,z0:int,n0:int,mid:int,nm:int,z2:int,n2:int,k:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(iterate(bi_merge_cell,nd,ints_set(s,d,0),d,z0,n0,mid,nm,z2,n2,k),d,0);
fn bi_balanced(na:int,nb:int,threshold:int,ca:int,cb:int)->bool
  = na>=threshold && nb>=threshold && 2*na>=ca && 2*nb>=cb && na<=2*nb && nb<=2*na;
fn bi_split_worth(s:ints,a:int,na:int,b:int,nb:int,threshold:int,ca:int,cb:int)->bool
  = bi_balanced(na,nb,threshold,ca,cb) && 2*bi_count(s,a,na)>=na && 2*bi_count(s,b,nb)>=nb;
// Exact subtractive split identity over mathematical integers. Base
// denotes the place value of the split, not a machine-size number.
fn bi_split_law(a0:int,a1:int,b0:int,b1:int,base:int)->bool
  ensures result
  = (a0+base*a1)*(b0+base*b1)==
    a0*b0+base*(a0*b0+a1*b1+(a1-a0)*(b0-b1))+base*base*a1*b1;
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

// Physical collection lengths are unsigned two-limb coordinates in
// the same region. The caller admits the actual count before mutation.
fn bi_size(s:ints,a:int)->int
  = ints_get(s,a,0)+65536*ints_get(s,a+1,0);
// Directory offsets are relative to their own immutable input
// region. A compact row therefore has no machine-address identity.
fn bi_directory_offset(s:ints,a:int,i:int)->int
  = bi_size(s,a+2+2*i);
fn bi_directory_row(s:ints,a:int,i:int,header:int)->int
  = a+header+bi_directory_offset(s,a,i);
fn bi_store_size(s:ints,d:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let hi=bi_high(n) in ints_set(ints_set(s,d,n-65536*hi),d+1,hi);
fn bi_index_slot(s:ints,d:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_store_size(ints_set(s,d,0),d+1,n);
fn bi_index(s:ints,a:int,n:int)->int
  = bi_negative(s,a,n) || bi_used(s,a,n)>2 ? -1 :
    bi_limb(s,a,n,0)+65536*bi_limb(s,a,n,1);
fn bi_clamped_index(s:ints,a:int,n:int,limit:int)->int
  = bi_negative(s,a,n) ? 0 : let i=bi_index(s,a,n) in i<0 || i>limit ? limit : i;
fn bi_move_word(s:ints,i:int,d:int,a:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d+i,ints_get(s,a+i,0));
fn bi_move(s:ints,d:int,a:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = iterate(bi_move_word,n,s,d,a);
fn bi_zero_extend(s:ints,d:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = iterate(bi_clear,n-1,s,d+1);
fn bi_assign(s:ints,d:int,nd:int,a:int,na:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_copy(s,d,nd,a,na,bi_negative(s,a,na));
