// Exact signed integer projection, little-endian radix 65536.
// A slot consists of one sign word and its physically admitted limb extent.
// Zero is normalized to sign zero. Every limb is a u16 lane, including
// the temporary carry. The machine planner keeps operands disjoint from
// the destination and chooses the extent from the mathematical expression.
/// Pack two non-negative coordinates (< 1048576) into one integer word.
fn bi_pack2(x:int,y:int)->int = x + y*1048576;
/// Pack three non-negative coordinates (< 1048576) into one integer word.
fn bi_pack3(x:int,y:int,z:int)->int = x + y*1048576 + z*1099511627776;
/// Extract lane 0 (bits 0..19) from a packed coordinate word.
fn bi_lane0(v:int)->int = v % 1048576;
/// Extract lane 1 (bits 20..39) from a packed coordinate word.
fn bi_lane1(v:int)->int = (v / 1048576) % 1048576;
/// Extract lane 2 (bits 40..59) from a packed coordinate word.
fn bi_lane2(v:int)->int = v / 1099511627776;
/// Read limb `i` from big-integer slot at offset `a` of length `n` in `s`, returning 0 out of bounds.
fn bi_limb(s:ints,a:int,n:int,i:int)->int
  = i<0 || i>=n ? 0 : ints_get(s,a+1+i,0);
/// Fold whether limb `i` at offset `a` in `s` is nonzero into accumulator `v`.
fn bi_nonzero_step(v:bool,i:int,s:ints,a:int)->bool
  = v || ints_get(s,a+1+i,0)!=0;
/// Return true if any of the `n` limbs at offset `a` in `s` is nonzero.
fn bi_nonzero(s:ints,a:int,n:int)->bool
  = n>0 && (ints_get(s,a+n,0)!=0 || iterate(bi_nonzero_step,n-1,false,s,a));
/// Return true if the big-integer at offset `a` has sign bit 1 and a nonzero magnitude.
fn bi_negative(s:ints,a:int,n:int)->bool
  = ints_get(s,a,0)==1 && bi_nonzero(s,a,n);
/// Return the normalized sign (-1, 0, or 1) of the big-integer at offset `a` in `s`.
fn bi_sign(s:ints,a:int,n:int)->int
  = bi_negative(s,a,n) ? -1 : bi_nonzero(s,a,n) ? 1 : 0;
/// Store the normalized sign word at `d` (0 when magnitude is zero) in `s`.
fn bi_finish(s:ints,d:int,n:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d,negative && bi_nonzero(s,d,n) ? 1 : 0);
/// Copy limb `i` from big-integer `(a, na)` to destination offset `d` in `s`.
fn bi_copy_cell(s:ints,i:int,d:int,a:int,na:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d+1+i,bi_limb(s,a,na,i));
/// Copy magnitude of `(a, na)` into `(d, nd)` and finalize its sign word.
fn bi_copy(s:ints,d:int,nd:int,a:int,na:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_copy_cell,nd,s,d,a,na),d,nd,negative);
/// Copy big-integer `(a, na)` into `(d, nd)` with negated sign.
fn bi_neg(s:ints,d:int,nd:int,a:int,na:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_copy(s,d,nd,a,na,!bi_negative(s,a,na));
/// Compare one big-endian limb pair of packed `ab=(a,b)` and `nn=(na,nb,n)`, preserving non-zero `c`.
fn bi_compare_cell(c:int,i:int,s:ints,ab:int,nn:int)->int
  = c!=0 ? c : let j=bi_lane2(nn)-1-i,x=bi_limb(s,bi_lane0(ab),bi_lane0(nn),j),y=bi_limb(s,bi_lane1(ab),bi_lane1(nn),j) in
    x<y ? -1 : x>y ? 1 : 0;
/// Compare magnitudes of `(a, na)` and `(b, nb)`, returning -1, 0, or 1.
fn bi_magnitude_order(s:ints,a:int,na:int,b:int,nb:int)->int
  = let n=na>nb ? na : nb in iterate(bi_compare_cell,n,0,s,bi_pack2(a,b),bi_pack3(na,nb,n));
/// Compare signed big-integers `(a, na)` and `(b, nb)`, returning -1, 0, or 1.
fn bi_order(s:ints,a:int,na:int,b:int,nb:int)->int
  = let x=bi_sign(s,a,na),y=bi_sign(s,b,nb) in
    x<y ? -1 : x>y ? 1 : x==0 ? 0 :
    x*bi_magnitude_order(s,a,na,b,nb);
/// Add limb `i` of packed `ab=(a,b)` and `nn=(na,nb)` with carry propagation into `d`.
fn bi_add_cell(s:ints,i:int,d:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let t=bi_limb(s,bi_lane0(ab),bi_lane0(nn),i)+bi_limb(s,bi_lane1(ab),bi_lane1(nn),i)+ints_get(s,d,0),
      c=t>=65536 ? 1 : 0 in
    ints_set(ints_set(s,d+1+i,t-65536*c),d,c);
/// Subtract limb `i` of packed `ab=(a,b)` and `nn=(na,nb)` with borrow propagation into `d`.
fn bi_sub_cell(s:ints,i:int,d:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let t=bi_limb(s,bi_lane0(ab),bi_lane0(nn),i)-bi_limb(s,bi_lane1(ab),bi_lane1(nn),i)-ints_get(s,d,0),
      c=t<0 ? 1 : 0 in
    ints_set(ints_set(s,d+1+i,t+65536*c),d,c);
/// Add magnitudes of packed `ab=(a,b)` and `nn=(na,nb)` into `(d, nd)` and apply `negative` sign.
fn bi_add_magnitude(s:ints,d:int,nd:int,ab:int,nn:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_add_cell,nd,ints_set(s,d,0),d,ab,nn),d,nd,negative);
/// Subtract magnitude of packed `ab=(a,b)` and `nn=(na,nb)` into `(d, nd)` and apply `negative` sign.
fn bi_sub_magnitude(s:ints,d:int,nd:int,ab:int,nn:int,negative:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(iterate(bi_sub_cell,nd,ints_set(s,d,0),d,ab,nn),d,nd,negative);
/// Compute signed addition or subtraction of packed `ab=(a,b)` and `nn=(na,nb)` into `(d, nd)`.
fn bi_add(s:ints,d:int,nd:int,ab:int,nn:int,subtract:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=bi_lane0(ab),b=bi_lane1(ab),na=bi_lane0(nn),nb=bi_lane1(nn) in
    let x=bi_negative(s,a,na),y=bi_negative(s,b,nb)!=subtract in
    x==y ? bi_add_magnitude(s,d,nd,ab,nn,x) :
    bi_magnitude_order(s,a,na,b,nb)>=0 ? bi_sub_magnitude(s,d,nd,ab,nn,x) :
    bi_sub_magnitude(s,d,nd,bi_pack2(b,a),bi_pack2(nb,na),y);
// Reuse the source-owned exact byte quotient used by the x86 emitter.
// For an admitted 32-bit unsigned product-plus-carry, two byte
// quotients give the high half without any host division.
/// Return the high 16-bit quotient `floor(n / 65536)` for a 32-bit unsigned integer `n`.
fn bi_high(n:int)->int
  ensures 0<=n && n<=4294967295 ? 0<=result && result<=65535 && 65536*result<=n && n<65536*(result+1) : true
  = let a=xc_digit(n,16777216),b=xc_digit(n-a*16777216,65536) in 256*a+b;
/// Zero out limb `i` at destination offset `d` in `s`.
fn bi_clear(s:ints,i:int,d:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d+1+i,0);
/// Multiply limb `i` of `a` by limb `j` of `b` (packed `ab=(a,b)`) and accumulate into `d + 1 + i + j`.
fn bi_mul_cell(s:ints,j:int,d:int,ab:int,i:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=bi_lane0(ab),b=bi_lane1(ab) in
    let at=d+1+i+j,t=ints_get(s,at,0)+ints_get(s,a+1+i,0)*ints_get(s,b+1+j,0)+ints_get(s,d,0),
      c=bi_high(t) in
    ints_set(ints_set(s,at,t-65536*c),d,c);
/// Propagate a multiplication carry word across limbs from `at` up to `end` in `s`.
fn bi_mul_carry(s:ints,d:int,at:int,end:int)->ints
  ensures ints_len(result)==ints_len(s)
  = at<=end ? ints_set(s,at,ints_get(s,d,0)) : s;
/// Multiply one limb row `i` of packed `ab=(a,b)` against `nb` limbs into packed `dn=(d,nd)`.
fn bi_mul_row(s:ints,i:int,dn:int,ab:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let d=bi_lane0(dn),nd=bi_lane1(dn) in
    i>=nd ? s : let n=nb<nd-i ? nb : nd-i in
    bi_mul_carry(iterate(bi_mul_cell,n,ints_set(s,d,0),d,ab,i),d,d+1+i+n,d+nd);
// Significant extent is independent of the allocated limb capacity.
// Empty magnitudes need no product rows; zero rows need no writes.
/// Find the highest nonzero limb index scanning downward from `capacity`.
fn bi_used_cell(n:int,i:int,s:ints,a:int,capacity:int)->int
  = n!=0 ? n : ints_get(s,a+capacity-i,0)!=0 ? capacity-i : 0;
/// Return the count of active limbs (up to the highest nonzero limb) in `(a, n)`.
fn bi_used(s:ints,a:int,n:int)->int
  = n<=0 ? 0 : ints_get(s,a+n,0)!=0 ? n : iterate(bi_used_cell,n-1,0,s,a,n-1);
/// Increment `count` if limb `i` at offset `a` in `s` is nonzero.
fn bi_count_cell(count:int,i:int,s:ints,a:int)->int
  = count+(ints_get(s,a+1+i,0)!=0 ? 1 : 0);
/// Count nonzero limbs in `(a, n)` of `s`.
fn bi_count(s:ints,a:int,n:int)->int
  = iterate(bi_count_cell,n,0,s,a);
/// Choose the sparser operand as the outer loop factor for schoolbook multiplication.
fn bi_outer_first(s:ints,a:int,na:int,b:int,nb:int)->bool
  = na<16 || nb<16 ? na<=nb :
    bi_count(s,a,na)*nb<=bi_count(s,b,nb)*na;
/// Invoke `bi_mul_row` only when limb `i` of `a` in packed `ab=(a,b)` is nonzero.
fn bi_mul_nonzero_row(s:ints,i:int,dn:int,ab:int,nb:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,bi_lane0(ab)+1+i,0)==0 ? s : bi_mul_row(s,i,dn,ab,nb);
/// Perform schoolbook multiplication of packed `ab=(a,b)` and `nn=(na,nb)` into `(d, nd)`.
fn bi_school(s:ints,d:int,nd:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=bi_lane0(ab),b=bi_lane1(ab),na=bi_lane0(nn),nb=bi_lane1(nn) in
    let cleared=iterate(bi_clear,nd,s,d) in
    na==0 || nb==0 ? ints_set(cleared,d,0) :
    bi_outer_first(s,a,na,b,nb) ? ints_set(iterate(bi_mul_nonzero_row,na,cleared,bi_pack2(d,nd),ab,nb),d,0) :
    ints_set(iterate(bi_mul_nonzero_row,nb,cleared,bi_pack2(d,nd),bi_pack2(b,a),na),d,0);
/// Compute the unsigned product magnitude of packed `ab=(a,b)` and `nn=(na,nb)` into `(d, nd)`.
fn bi_mul_magnitude(s:ints,d:int,nd:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=bi_lane0(ab),b=bi_lane1(ab),na=bi_lane0(nn),nb=bi_lane1(nn) in
    bi_school(s,d,nd,ab,bi_pack2(bi_used(s,a,na),bi_used(s,b,nb)));
/// Multiply signed big-integers packed `ab=(a,b)` and `nn=(na,nb)` into `(d, nd)` with sign normalization.
fn bi_mul(s:ints,d:int,nd:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(bi_mul_magnitude(s,d,nd,ab,nn),d,nd,
      bi_negative(s,bi_lane0(ab),bi_lane0(nn))!=bi_negative(s,bi_lane1(ab),bi_lane1(nn)));
/// Finalize the sign word of a product in `(d, nd)` from operand signs in packed `ab=(a,b)` and `nn=(na,nb)`.
fn bi_product_sign(s:ints,d:int,nd:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_finish(s,d,nd,bi_negative(s,bi_lane0(ab),bi_lane0(nn))!=bi_negative(s,bi_lane1(ab),bi_lane1(nn)));

// Differences of magnitude views may start at a limb, not a sign lane.
// Read only their magnitude coordinates. This is the subtractive
// Karatsuba identity; unlike additive splitting, differences never
// acquire an extra limb.
/// Store the signed difference `a - b` magnitude for packed `ab=(a,b)`, `nn=(na,nb)` into `(d, nd)`.
fn bi_difference(s:ints,d:int,nd:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=bi_lane0(ab),b=bi_lane1(ab),na=bi_lane0(nn),nb=bi_lane1(nn) in
    bi_magnitude_order(s,a,na,b,nb)>=0 ?
      bi_sub_magnitude(s,d,nd,ab,nn,false) :
      bi_sub_magnitude(s,d,nd,bi_pack2(b,a),bi_pack2(nb,na),true);
/// Return the base-65536 carry `floor(t / 65536)` for a Karatsuba merge sum `t`.
fn bi_merge_carry(t:int)->int
  ensures 0<=t && t<=196607 ? 0<=result && result<=2 && 65536*result<=t && t<65536*(result+1) : true
  = t>=131072 ? 2 : t>=65536 ? 1 : 0;
/// Merge limb `i` of packed Karatsuba partial products `dz=(d,z0,mid)`, `z2n=(z2,k)`, `ns=(n0,nm,n2)`.
fn bi_merge_cell(s:ints,i:int,dz:int,z2k:int,ns:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let d=bi_lane0(dz),z0=bi_lane1(dz),mid=bi_lane2(dz),z2=bi_lane0(z2k),k=bi_lane1(z2k) in
    let n0=bi_lane0(ns),nm=bi_lane1(ns),n2=bi_lane2(ns) in
    let t=bi_limb(s,z0,n0,i)+bi_limb(s,mid,nm,i-k)+bi_limb(s,z2,n2,i-2*k)+ints_get(s,d,0),
      c=bi_merge_carry(t) in
    ints_set(ints_set(s,d+1+i,t-65536*c),d,c);
/// Combine Karatsuba sub-products packed in `dn=(d,nd)`, `zm=(z0,mid,z2)`, `ns=(n0,nm,n2)`, and split `k`.
fn bi_merge(s:ints,dn:int,zm:int,ns:int,k:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let d=bi_lane0(dn),nd=bi_lane1(dn) in
    ints_set(iterate(bi_merge_cell,nd,ints_set(s,d,0),bi_pack3(d,bi_lane0(zm),bi_lane1(zm)),bi_pack2(bi_lane2(zm),k),ns),d,0);
/// Return true if both operand sizes exceed `threshold` and remain balanced relative to `ca, cb`.
fn bi_balanced(na:int,nb:int,threshold:int,ca:int,cb:int)->bool
  = na>=threshold && nb>=threshold && 2*na>=ca && 2*nb>=cb && na<=2*nb && nb<=2*na;
/// Return true when Karatsuba splitting is worthwhile for packed `ab=(a,b)` and `nn=(na,nb)`.
fn bi_split_worth(s:ints,ab:int,nn:int,threshold:int,ca:int,cb:int)->bool
  = let a=bi_lane0(ab),b=bi_lane1(ab),na=bi_lane0(nn),nb=bi_lane1(nn) in
    bi_balanced(na,nb,threshold,ca,cb) && 2*bi_count(s,a,na)>=na && 2*bi_count(s,b,nb)>=nb;
// Exact subtractive split identity over mathematical integers. Base
// denotes the place value of the split, not a machine-size number.
/// Check the algebraic identity `(a0+B*a1)*(b0+B*b1) == z0 + B*mid + B^2*z2`.
fn bi_split_law(a0:int,a1:int,b0:int,b1:int,base:int)->bool
  ensures result
  = (a0+base*a1)*(b0+base*b1)==
    a0*b0+base*(a0*b0+a1*b1+(a1-a0)*(b0-b1))+base*base*a1*b1;
/// Return true if the boolean big-integer slot at offset `a` is nonzero.
fn bi_truth(s:ints,a:int)->bool
  = ints_get(s,a+1,0)!=0;
/// Store a boolean value (`0` or `1`) as a big-integer slot at offset `d` in `s`.
fn bi_bool(s:ints,d:int,v:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,d,0),d+1,v ? 1 : 0);
/// Select packed `ab=(a,b)`, `nn=(na,nb)` based on slot `c`, copying into `(d, nd)`.
fn bi_choose(s:ints,d:int,nd:int,c:int,ab:int,nn:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=bi_lane0(ab),b=bi_lane1(ab),na=bi_lane0(nn),nb=bi_lane1(nn) in
    bi_truth(s,c) ? bi_copy(s,d,nd,a,na,bi_negative(s,a,na)) :
    bi_copy(s,d,nd,b,nb,bi_negative(s,b,nb));

/// Validate that big-integer slot `(a, n)` satisfies sign, top-limb bound `top`, and `boolean` invariants.
fn bi_input(s:ints,a:int,n:int,top:int,boolean:bool)->bool
  = let sign=ints_get(s,a,2) in
    ints_get(s,a+n,65536)<=top &&
    (boolean ? sign==0 : sign==0 || sign==1 && bi_nonzero(s,a,n));
/// Evaluate relational operator code `op` (`0..5`: eq, ne, lt, le, gt, ge) on comparison result `c`.
fn bi_predicate(c:int,op:int)->bool
  = op==0 ? c==0 : op==1 ? c!=0 : op==2 ? c<0 :
    op==3 ? c<=0 : op==4 ? c>0 : c>=0;
/// Compare packed `ab=(a,b)` and `nn=(na,nb)` under operator code `op` and store boolean result at `d`.
fn bi_compare(s:ints,d:int,ab:int,nn:int,op:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_bool(s,d,bi_predicate(bi_order(s,bi_lane0(ab),bi_lane0(nn),bi_lane1(ab),bi_lane1(nn)),op));
/// Apply logical operator code `op` to boolean slots `a` and `b`, storing the result at `d`.
fn bi_logic(s:ints,d:int,a:int,b:int,op:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_bool(s,d,op==0 ? bi_truth(s,a)&&bi_truth(s,b) :
    op==1 ? bi_truth(s,a)||bi_truth(s,b) : !bi_truth(s,a));

// Physical collection lengths are unsigned two-limb coordinates in
// the same region. The caller admits the actual count before mutation.
/// Decode a 32-bit unsigned size stored as two 16-bit limbs at offset `a` in `s`.
fn bi_size(s:ints,a:int)->int
  = ints_get(s,a,0)+65536*ints_get(s,a+1,0);
// Directory offsets are relative to their own immutable input
// region. A compact row therefore has no machine-address identity.
/// Read the 32-bit relative offset of directory entry `i` from the header at `a`.
fn bi_directory_offset(s:ints,a:int,i:int)->int
  = bi_size(s,a+2+2*i);
/// Compute the absolute index of directory entry `i` relative to `a + header`.
fn bi_directory_row(s:ints,a:int,i:int,header:int)->int
  = a+header+bi_directory_offset(s,a,i);
/// Encode 32-bit unsigned integer `n` into two 16-bit limbs at offset `d` in `s`.
fn bi_store_size(s:ints,d:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let hi=bi_high(n) in ints_set(ints_set(s,d,n-65536*hi),d+1,hi);
/// Write a non-negative 32-bit index `n` into a big-integer slot at offset `d`.
fn bi_index_slot(s:ints,d:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_store_size(ints_set(s,d,0),d+1,n);
/// Decode a non-negative 32-bit index from `(a, n)`, returning -1 if negative or too wide.
fn bi_index(s:ints,a:int,n:int)->int
  = bi_negative(s,a,n) || bi_used(s,a,n)>2 ? -1 :
    bi_limb(s,a,n,0)+65536*bi_limb(s,a,n,1);
/// Decode an index from `(a, n)` clamped into the closed range `[0, limit]`.
fn bi_clamped_index(s:ints,a:int,n:int,limit:int)->int
  = bi_negative(s,a,n) ? 0 : let i=bi_index(s,a,n) in i<0 || i>limit ? limit : i;
/// Copy word `i` from offset `a` to destination offset `d` in `s`.
fn bi_move_word(s:ints,i:int,d:int,a:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,d+i,ints_get(s,a+i,0));
/// Copy `n` words from offset `a` to destination offset `d` in `s`.
fn bi_move(s:ints,d:int,a:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = iterate(bi_move_word,n,s,d,a);
/// Zero the upper `n - 1` limbs starting after the first limb at offset `d`.
fn bi_zero_extend(s:ints,d:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = iterate(bi_clear,n-1,s,d+1);
/// Copy signed big-integer `(a, na)` into `(d, nd)` preserving its sign.
fn bi_assign(s:ints,d:int,nd:int,a:int,na:int)->ints
  ensures ints_len(result)==ints_len(s)
  = bi_copy(s,d,nd,a,na,bi_negative(s,a,na));
